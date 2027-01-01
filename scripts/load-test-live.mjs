/**
 * Quota-safe load test against the REAL Firebase project and the live site.
 *
 *   node scripts/load-test-live.mjs --users 1000 --landlords 20 --window 60
 *
 * Users arrive spread evenly over --window minutes (a steady flow, the way
 * real traffic builds up), instead of all at once. The test counts every
 * Firestore read and write it makes and stops starting new users before it
 * would pass --max-reads or --max-writes, so it can't use up the Spark plan's
 * free daily quota (50,000 reads, 20,000 writes). Leave room for real visitors.
 *
 * Accounts are made with the admin SDK (one address may only sign up about 100
 * accounts an hour, a limit real users spread across many phones never meet),
 * then each user signs in and acts through the normal web SDK and security
 * rules: landlords publish a listing; students browse the live site, open
 * listings, save one and send a rental request to a load-test landlord (never
 * to the AI testers or real landlords). Everything is deleted at the end.
 *
 * Needs FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, and
 * testing/ai-testers/state/bypass-header if the site's firewall checks bots.
 */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import admin from 'firebase-admin';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  getFirestore, collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, query, where,
  writeBatch, serverTimestamp, terminate,
} from 'firebase/firestore';

// The web app's public config (src/firebase/config.ts is a plain object).
const configSource = fs.readFileSync(new URL('../src/firebase/config.ts', import.meta.url), 'utf8');
const firebaseConfig = JSON.parse(configSource.slice(configSource.indexOf('{'), configSource.lastIndexOf('}') + 1));

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const TOTAL = Number(arg('users', 1000));
const LANDLORDS = Number(arg('landlords', 20));
const STUDENTS = TOTAL - LANDLORDS;
const WINDOW_MS = Number(arg('window', 60)) * 60_000;
const MAX_READS = Number(arg('max-reads', 25_000));
const MAX_WRITES = Number(arg('max-writes', 10_000));
const APP_URL = String(arg('app-url', 'https://lodger-ancient.vercel.app')).replace(/\/$/, '');
const KEEP = process.argv.includes('--keep');

const projectId = process.env.FIREBASE_PROJECT_ID;
if (!projectId || projectId !== firebaseConfig.projectId) {
  console.error('Set FIREBASE_PROJECT_ID (and the admin credentials) for the project in src/firebase/config.ts.');
  process.exit(1);
}
admin.initializeApp({
  credential: admin.credential.cert({ projectId, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }),
});

const bypassFile = new URL('../testing/ai-testers/state/bypass-header', import.meta.url);
const siteHeaders = {};
if (fs.existsSync(bypassFile)) {
  const [name, ...rest] = fs.readFileSync(bypassFile, 'utf8').split(':');
  siteHeaders[name.trim().toLowerCase()] = rest.join(':').trim();
}

const RUN = `load-${Date.now().toString(36)}-`;
const PASSWORD = crypto.randomBytes(12).toString('base64url');
const stats = { reads: 0, writes: 0, ops: {}, failures: {}, started: 0, skipped: 0 };
const countRead = (n) => { stats.reads += Math.max(1, n); };
const countWrite = (n = 1) => { stats.writes += n; };
// Worst-case cost of one student journey, for the budget check before each start.
const STUDENT_READS = 16, STUDENT_WRITES = 8;

async function timed(name, fn) {
  const start = performance.now();
  try {
    return await fn();
  } catch (error) {
    const key = `${name}: ${String(error?.code || error?.message || error).slice(0, 90)}`;
    stats.failures[key] = (stats.failures[key] || 0) + 1;
    throw error;
  } finally {
    (stats.ops[name] ||= []).push(performance.now() - start);
  }
}

async function refreshSite() {
  if (!landlordToken) return;
  const res = await fetch(`${APP_URL}/api/properties/refresh`, {
    method: 'POST', headers: { ...siteHeaders, Authorization: `Bearer ${landlordToken}` },
  }).catch((e) => ({ ok: false, status: e.message }));
  if (!res.ok) console.log(`Listing refresh failed: ${res.status}`);
}

async function page(path) {
  const res = await fetch(`${APP_URL}${path}`, { headers: siteHeaders });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  if (/verify your browser|Security Checkpoint/i.test(html)) throw new Error('blocked by the bot checkpoint');
  return html;
}

async function asUser(label, role, i, fn) {
  const email = `${RUN}${role}-${i}@testers.lodger`;
  const app = initializeApp(firebaseConfig, `${label}-${RUN}`);
  const db = getFirestore(app);
  try {
    const record = await timed('create account', () => admin.auth().createUser({ email, password: PASSWORD, displayName: `Load ${role} ${i}` }));
    const { user } = await timed('sign in', () => signInWithEmailAndPassword(getAuth(app), email, PASSWORD));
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
    await fn({ db, user, uid: record.uid });
    return true;
  } catch {
    return false;
  } finally {
    await terminate(db).catch(() => {});
    await deleteApp(app).catch(() => {});
  }
}

const listings = [];
let landlordToken = null; // to ask the site to refresh its listing cache
const cities = ['Lagos', 'Port Harcourt'];

async function landlordJourney(i) {
  return asUser(`landlord-${i}`, 'landlord', i, async ({ db, user }) => {
    await timed('publish listing', async () => {
      const ref = doc(collection(db, 'properties'));
      const city = cities[i % 2];
      const data = {
        id: ref.id, landlordId: user.uid, title: `Load test room ${i}`, description: 'Load test listing, removed after the test.',
        price: 60000 + (i % 10) * 10000, currency: 'NGN', type: 'Self Contain', status: 'available',
        bedrooms: 1, bathrooms: 1, amenities: ['Borehole water'], rules: [], leaseTemplate: 'x'.repeat(120),
        images: ['/images/fallback/room-1.webp', '/images/fallback/room-2.webp', '/images/fallback/room-3.webp'],
        location: { address: `${i} Test Close`, city, state: city === 'Lagos' ? 'Lagos' : 'Rivers', country: 'Nigeria',
          school: city === 'Lagos' ? 'University of Lagos' : 'University of Port Harcourt' },
        createdAt: new Date().toISOString(),
      };
      await setDoc(ref, data);
      countWrite();
      listings.push(data);
      landlordToken ||= await user.getIdToken();
    });
  });
}

async function studentJourney(i) {
  return asUser(`student-${i}`, 'student', i, async ({ db, user }) => {
    // Browse: listings arrive with the page from the server's shared cache.
    await timed('browse page', () => page('/properties'));
    const opened = [0, 1, 2].map((k) => listings[(i * 7 + k * 3) % listings.length]);
    for (const listing of opened) {
      await timed('open listing', async () => {
        await page(`/properties/${listing.id}`);
        // The reads the listing page still makes in the browser.
        await getDoc(doc(db, 'properties', listing.id)); countRead(1);
        await getDoc(doc(db, 'users', listing.landlordId)); countRead(1);
        const reviews = await getDocs(query(collection(db, 'propertyReviews'), where('propertyId', '==', listing.id)));
        countRead(reviews.size);
        const mine = await getDocs(query(collection(db, 'rentalApplications'),
          where('tenantId', '==', user.uid), where('propertyId', '==', listing.id)));
        countRead(mine.size);
      });
    }
    await timed('save home', async () => {
      await setDoc(doc(db, 'users', user.uid, 'private', 'details'), { bookmarkedPropertyIds: [opened[0].id] }, { merge: true });
      countWrite();
    });
    const target = opened[0];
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (arr, p) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] ?? 0;
};

console.log(`Load test ${RUN}: ${LANDLORDS} landlords, then ${STUDENTS} students over ${WINDOW_MS / 60000} min`);
console.log(`Budget: ${MAX_READS.toLocaleString()} reads, ${MAX_WRITES.toLocaleString()} writes. Site: ${APP_URL}\n`);
const t0 = performance.now();

const landlordResults = await Promise.all(Array.from({ length: LANDLORDS }, (_, i) => landlordJourney(i)));
const landlordsOk = landlordResults.filter(Boolean).length;
if (!listings.length) {
  console.error('No listings were published; stopping.', stats.failures);
} else {
  // Ask the site to show the new listings now, as the listing wizard does.
  await refreshSite();

  const gap = WINDOW_MS / Math.max(1, STUDENTS);
  const running = [];
  let ok = 0, failed = 0, lastReport = performance.now();
  for (let i = 0; i < STUDENTS; i++) {
    if (stats.reads + STUDENT_READS > MAX_READS || stats.writes + STUDENT_WRITES > MAX_WRITES) {
      stats.skipped = STUDENTS - i;
      console.log(`Budget reached after ${i} students; not starting the other ${stats.skipped}.`);
      break;
    }
    stats.started++;
    running.push(studentJourney(i).then((r) => (r ? ok++ : failed++)));
    if (performance.now() - lastReport > 60_000) {
      lastReport = performance.now();
      console.log(`${((performance.now() - t0) / 60000).toFixed(1)} min: ${stats.started} started, ${ok} done, ${failed} failed, ${stats.reads} reads, ${stats.writes} writes`);
    }
    await sleep(gap);
  }
  await Promise.all(running);
  const t1 = performance.now();

  console.log(`\nLandlords: ${landlordsOk}/${LANDLORDS} published`);
  console.log(`Students:  ${ok} completed, ${failed} failed, ${stats.skipped} not started (budget)`);
  console.log(`Time:      ${((t1 - t0) / 60000).toFixed(1)} min\n`);
  console.log('Step                      count    p50 ms   p95 ms   max ms');
  for (const [name, times] of Object.entries(stats.ops)) {
    console.log(`${name.padEnd(24)} ${String(times.length).padStart(6)} ${pct(times, 50).toFixed(0).padStart(9)} ${pct(times, 95).toFixed(0).padStart(8)} ${Math.max(...times).toFixed(0).padStart(8)}`);
  }
  const perStudent = (n) => (n / Math.max(1, ok + failed)).toFixed(1);
  console.log(`\nFirestore reads:  ${stats.reads.toLocaleString()} (about ${perStudent(stats.reads)} per student)`);
  console.log(`Firestore writes: ${stats.writes.toLocaleString()} (about ${perStudent(stats.writes)} per student)`);
  console.log(`Of Spark's free daily quota: ${(stats.reads / 500).toFixed(1)}% of reads, ${(stats.writes / 200).toFixed(1)}% of writes`);
  if (Object.keys(stats.failures).length) {
    console.log('\nFailures:');
    for (const [k, v] of Object.entries(stats.failures)) console.log(`  ${v} x ${k}`);
  }
}

if (KEEP) {
  console.log(`\nKept the test data. Remove it with: node scripts/remove-tester-data.mjs --yes --only ${RUN}`);
} else {
  console.log('\nRemoving the test accounts and everything they made...');
  // Take the listings down first and refresh the site while a test landlord still exists.
  const db = admin.firestore();
  await Promise.all(listings.map((l) => db.collection('properties').doc(l.id).delete()));
  await refreshSite();
  spawnSync(process.execPath, ['scripts/remove-tester-data.mjs', '--yes', '--only', RUN], { stdio: 'inherit' });
}
process.exit(0);
