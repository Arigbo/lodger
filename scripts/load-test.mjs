/**
 * Load test: many simulated users hitting Lodger at once, against the local
 * Firebase emulators ONLY (it refuses to run against a real project).
 *
 *   npm run emulators            # in one terminal
 *   node scripts/load-test.mjs --users 1000 --landlords 100 --concurrency 200
 *
 * Add --app-url http://localhost:3000 (a production build run against the
 * emulators) to load pages from the website as a browser would: listings then
 * come from the server's shared cache, and only the reads the browser still
 * makes itself are counted.
 *
 * Landlords sign up and publish listings; students sign up, browse, open
 * listings, save one and send a rental request, using the same queries and
 * writes as the app. It reports timings, failures, and how many Firestore
 * reads and writes each journey costs, to compare with the Spark plan's daily
 * free quota (50,000 reads, 20,000 writes).
 */
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword } from 'firebase/auth';
import {
  getFirestore, connectFirestoreEmulator, collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc,
  query, where, limit, writeBatch, serverTimestamp, terminate,
} from 'firebase/firestore';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? Number(process.argv[i + 1]) : fallback;
};
const TOTAL = arg('users', 1000);
const LANDLORDS = arg('landlords', Math.round(TOTAL / 10));
const STUDENTS = TOTAL - LANDLORDS;
const LISTINGS_PER_LANDLORD = arg('listings', 2);
const CONCURRENCY = arg('concurrency', 200);
const appUrlIndex = process.argv.indexOf('--app-url');
const APP_URL = appUrlIndex > -1 ? process.argv[appUrlIndex + 1].replace(/\/$/, '') : null;
const FS_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const PROJECT = 'demo-lodger'; // "demo-" projects can only ever reach the emulators.

const RUN = Date.now().toString(36);
const stats = { reads: 0, writes: 0, ops: {}, failures: {} };
const countRead = (n) => { stats.reads += Math.max(1, n); }; // an empty query still costs one read
const countWrite = (n = 1) => { stats.writes += n; };

async function timed(name, fn) {
  const start = performance.now();
  try {
    return await fn();
  } catch (error) {
    const key = `${name}: ${String(error?.code || error?.message || error).slice(0, 80)}`;
    stats.failures[key] = (stats.failures[key] || 0) + 1;
    throw error;
  } finally {
    (stats.ops[name] ||= []).push(performance.now() - start);
  }
}

async function session(label, fn) {
  const app = initializeApp({ projectId: PROJECT, apiKey: 'demo-key', authDomain: 'localhost' }, `${label}-${RUN}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
  const db = getFirestore(app);
  const [host, port] = FS_HOST.split(':');
  connectFirestoreEmulator(db, host, Number(port));
  try {
    await fn({ auth, db });
    return true;
  } catch {
    return false;
  } finally {
    await terminate(db).catch(() => {});
    await deleteApp(app).catch(() => {});
  }
}

async function signUp(auth, db, i, role) {
  const email = `load-${RUN}-${role}-${i}@load.test`;
  const { user } = await timed('sign up', () => createUserWithEmailAndPassword(auth, email, 'password123'));
  await timed('create profile', async () => {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', user.uid), {
      id: user.uid, name: `Load ${role} ${i}`, role, createdAt: new Date().toISOString(),
      ...(role === 'student' ? { school: i % 2 ? 'University of Lagos' : 'University of Port Harcourt' } : {}),
    });
    batch.set(doc(db, 'users', user.uid, 'private', 'details'), { email });
    await batch.commit();
    countWrite(2);
  });
  return user;
}

const cities = ['Lagos', 'Port Harcourt'];
async function landlordJourney(i) {
  return session(`landlord-${i}`, async ({ auth, db }) => {
    const user = await signUp(auth, db, i, 'landlord');
    for (let n = 0; n < LISTINGS_PER_LANDLORD; n++) {
      await timed('publish listing', async () => {
        const ref = doc(collection(db, 'properties'));
        const city = cities[(i + n) % 2];
        await setDoc(ref, {
          id: ref.id, landlordId: user.uid, title: `Load test room ${i}-${n}`, description: 'Load test listing',
          price: 40000 + ((i * 7 + n) % 20) * 5000, currency: 'NGN', type: 'Self Contain', status: 'available',
          bedrooms: 1, bathrooms: 1, amenities: ['Water'], rules: [], leaseTemplate: 'x'.repeat(120),
          images: ['/images/fallback/room-1.webp', '/images/fallback/room-2.webp', '/images/fallback/room-3.webp'],
          location: { address: `${i} Load Street`, city, state: city === 'Lagos' ? 'Lagos' : 'Rivers', country: 'Nigeria',
            school: city === 'Lagos' ? 'University of Lagos' : 'University of Port Harcourt' },
          createdAt: new Date().toISOString(),
        });
        countWrite();
      });
      if (APP_URL) {
        // As the wizard does after publishing: ask the site to show the new listing now.
        await timed('refresh public listings', async () => {
          const res = await fetch(`${APP_URL}/api/properties/refresh`, {
            method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}` },
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
        });
      }
    }
  });
}

async function studentJourney(i) {
  return session(`student-${i}`, async ({ auth, db }) => {
    const user = await signUp(auth, db, i, 'student');

    // Browse page.
    const listingIds = await timed('browse (all listings)', async () => {
      if (APP_URL) {
        // The page arrives with listings from the server's shared cache; the browser reads nothing.
        const res = await fetch(`${APP_URL}/properties`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        return [...new Set([...html.matchAll(/\/properties\/([A-Za-z0-9_-]{8,})/g)].map((m) => m[1]))];
      }
      // Without the website: the browser's own fallback query.
      const snap = await getDocs(query(collection(db, 'properties'), where('status', '==', 'available'), limit(500)));
      countRead(snap.size);
      return snap.docs.map((d) => d.id);
    });
    if (!listingIds.length) throw new Error('no listings to browse');

    // Open three listings, with the reads the listing page makes in the browser.
    const opened = [0, 1, 2].map((k) => listingIds[(i * 13 + k * 31) % listingIds.length]);
    const openedData = [];
    for (const id of opened) {
      await timed('open listing', async () => {
        if (APP_URL) {
          const res = await fetch(`${APP_URL}/properties/${id}`);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          await res.text();
        }
        const data = (await getDoc(doc(db, 'properties', id))).data(); // live listing (status changes)
        countRead(1);
        openedData.push(data);
        await getDoc(doc(db, 'users', data.landlordId)); countRead(1);
        const reviews = await getDocs(query(collection(db, 'propertyReviews'), where('propertyId', '==', id)));
        countRead(reviews.size);
        if (!APP_URL) {
          // Similar homes come with the page when the website serves it.
          const similar = await getDocs(query(collection(db, 'properties'), where('status', '==', 'available'),
            where('location.city', '==', data.location.city), limit(4)));
          countRead(similar.size);
        }
        const existing = await getDocs(query(collection(db, 'rentalApplications'),
          where('tenantId', '==', user.uid), where('propertyId', '==', id)));
        countRead(existing.size);
      });
    }

    // Save one home to the shortlist (private details).
    await timed('save home', async () => {
      await setDoc(doc(db, 'users', user.uid, 'private', 'details'), { bookmarkedPropertyIds: [opened[0]] }, { merge: true });
      countWrite();
    });

    // Send a rental request, exactly like request-to-rent.tsx.
    const target = openedData[0];
    await timed('send request', async () => {
      const text = `Hi, I'm interested in renting ${target.title}.`;
      const ref = await addDoc(collection(db, 'rentalApplications'), {
        propertyId: target.id, tenantId: user.uid, landlordId: target.landlordId, messageToLandlord: text,
        applicationDate: new Date().toISOString(), status: 'pending',
      });
      await updateDoc(ref, { id: ref.id });
      await addDoc(collection(db, 'messages'), {
        text, senderId: user.uid, recipientId: target.landlordId,
        participantIds: [user.uid, target.landlordId].sort(), timestamp: serverTimestamp(), read: false,
      });
      await addDoc(collection(db, 'notifications'), {
        userId: target.landlordId, title: 'New rental request', message: text, type: 'info', read: false,
        createdAt: new Date().toISOString(), link: '/landlord/requests',
      });
      countWrite(4);
    });
  });
}

async function pool(count, worker) {
  let next = 0, ok = 0, failed = 0;
  const lanes = Array.from({ length: Math.min(CONCURRENCY, count) }, async () => {
    while (next < count) {
      const i = next++;
      if (await worker(i)) ok++;
      else failed++;
    }
  });
  await Promise.all(lanes);
  return { ok, failed };
}

const pct = (arr, p) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] ?? 0;
};

if (!/^(127\.0\.0\.1|localhost):/.test(FS_HOST)) {
  console.error('Refusing to run: this load test only targets the local Firebase emulators.');
  process.exit(1);
}

console.log(`Load test ${RUN}: ${LANDLORDS} landlords (${LISTINGS_PER_LANDLORD} listings each), ${STUDENTS} students, ${CONCURRENCY} at a time${APP_URL ? `, pages from ${APP_URL}` : ''}\n`);
const t0 = performance.now();
const landlords = await pool(LANDLORDS, landlordJourney);
const t1 = performance.now();
const readsAfterLandlords = stats.reads, writesAfterLandlords = stats.writes;
const students = await pool(STUDENTS, studentJourney);
const t2 = performance.now();

console.log(`Landlords: ${landlords.ok} completed, ${landlords.failed} failed in ${((t1 - t0) / 1000).toFixed(1)}s`);
console.log(`Students:  ${students.ok} completed, ${students.failed} failed in ${((t2 - t1) / 1000).toFixed(1)}s`);
console.log(`Total:     ${((t2 - t0) / 1000).toFixed(1)}s, ${((LANDLORDS + STUDENTS) / ((t2 - t0) / 1000)).toFixed(1)} users/s\n`);
console.log('Step                      count    p50 ms   p95 ms   max ms');
for (const [name, times] of Object.entries(stats.ops)) {
  console.log(`${name.padEnd(24)} ${String(times.length).padStart(6)} ${pct(times, 50).toFixed(0).padStart(9)} ${pct(times, 95).toFixed(0).padStart(8)} ${Math.max(...times).toFixed(0).padStart(8)}`);
}
const studentReads = stats.reads - readsAfterLandlords, studentWrites = stats.writes - writesAfterLandlords;
console.log(`\nFirestore reads:  ${stats.reads.toLocaleString()} (${(studentReads / Math.max(1, students.ok + students.failed)).toFixed(0)} per student journey)`);
console.log(`Firestore writes: ${stats.writes.toLocaleString()} (${(studentWrites / Math.max(1, students.ok + students.failed)).toFixed(1)} per student journey)`);
console.log(`Spark free quota per day: 50,000 reads, 20,000 writes -> this run used ${(stats.reads / 500).toFixed(0)}% of reads, ${(stats.writes / 200).toFixed(0)}% of writes`);
if (Object.keys(stats.failures).length) {
  console.log('\nFailures:');
  for (const [k, v] of Object.entries(stats.failures)) console.log(`  ${v} x ${k}`);
}
process.exit(0);
