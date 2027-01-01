/**
 * Removes everything the AI testers created on the REAL Firebase project:
 * every account whose email ends in @testers.lodger, and their profiles,
 * listings, drafts, requests, leases, messages, notifications, reviews,
 * transactions, reports, listing view counts, listing check records, home
 * alerts, verification requests and listing reports, and strips their entries
 * from the photo and description indexes. Uses the admin credentials
 * (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY).
 *
 *   node scripts/remove-tester-data.mjs          # dry run: counts only
 *   node scripts/remove-tester-data.mjs --yes    # delete
 *   --only load-abc-                             # only emails starting with this
 */
import admin from 'firebase-admin';

const DOMAIN = '@testers.lodger';
const apply = process.argv.includes('--yes');
const onlyIndex = process.argv.indexOf('--only');
const ONLY = onlyIndex > -1 ? process.argv[onlyIndex + 1]?.toLowerCase() : null;
const projectId = process.env.FIREBASE_PROJECT_ID;
if (!projectId || !process.env.FIREBASE_CLIENT_EMAIL || !process.env.FIREBASE_PRIVATE_KEY) {
  console.error('Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.');
  process.exit(1);
}
admin.initializeApp({
  credential: admin.credential.cert({ projectId, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }),
});
const db = admin.firestore();

const testers = [];
let pageToken;
do {
  const page = await admin.auth().listUsers(1000, pageToken);
  testers.push(...page.users.filter((u) => {
    const email = u.email?.toLowerCase() ?? '';
    return email.endsWith(DOMAIN) && (!ONLY || email.startsWith(ONLY));
  }));
  pageToken = page.pageToken;
} while (pageToken);
const uids = testers.map((u) => u.uid);
console.log(`${testers.length} tester accounts on ${projectId}`);
if (!uids.length) process.exit(0);

/** Documents in `collection` where `field` matches any tester (in chunks of 30). */
async function byField(collection, field, op = 'in') {
  const refs = new Map();
  for (let i = 0; i < uids.length; i += 30) {
    const chunk = uids.slice(i, i + 30);
    const snap = await db.collection(collection).where(field, op === 'array' ? 'array-contains-any' : 'in', chunk).get();
    snap.docs.forEach((d) => refs.set(d.ref.path, d.ref));
  }
  return [...refs.values()];
}

const properties = await byField('properties', 'landlordId');
const targets = {
  properties,
  propertyStats: properties.map((p) => db.collection('propertyStats').doc(p.id)),
  propertyDrafts: await byField('propertyDrafts', 'landlordId'),
  rentalApplicationsAsTenant: await byField('rentalApplications', 'tenantId'),
  rentalApplicationsAsLandlord: await byField('rentalApplications', 'landlordId'),
  leaseAgreementsAsTenant: await byField('leaseAgreements', 'tenantId'),
  leaseAgreementsAsLandlord: await byField('leaseAgreements', 'landlordId'),
  messages: await byField('messages', 'participantIds', 'array'),
  notifications: await byField('notifications', 'userId'),
  transactionsAsTenant: await byField('transactions', 'tenantId'),
  transactionsAsLandlord: await byField('transactions', 'landlordId'),
  propertyReviews: await byField('propertyReviews', 'tenantId'),
  userReports: await byField('userReports', 'reporterId'),
  maintenanceRequests: await byField('maintenanceRequests', 'tenantId').catch(() => []),
  listingChecks: properties.map((p) => db.collection('listingChecks').doc(p.id)),
  homeAlerts: await byField('homeAlerts', 'userId'),
  verificationRequests: await byField('verificationRequests', 'userId'),
  listingReportsMade: await byField('reports', 'reporterId'),
  listingReportsReceived: await byField('reports', 'landlordId'),
};

/** Index documents (photo hash bands, description fingerprints) holding entries by a tester. */
const testerSet = new Set(uids);
const indexEdits = [];
for (const name of ['listingPhotoIndex', 'listingTextIndex']) {
  const snap = await db.collection(name).get();
  for (const d of snap.docs) {
    const entries = d.get('entries') ?? [];
    const kept = entries.filter((e) => !testerSet.has(e.l));
    if (kept.length !== entries.length) indexEdits.push({ ref: d.ref, kept });
  }
}
for (const [name, refs] of Object.entries(targets)) console.log(`${name}: ${refs.length}`);
console.log(`index documents to clean: ${indexEdits.length}`);

if (!apply) {
  console.log('\nDry run. Run again with --yes to delete all of the above, their profiles and accounts.');
  process.exit(0);
}
const seen = new Set();
for (const refs of Object.values(targets)) {
  for (const ref of refs) {
    if (seen.has(ref.path)) continue;
    seen.add(ref.path);
    await db.recursiveDelete(ref);
  }
}
for (const { ref, kept } of indexEdits) {
  if (kept.length) await ref.set({ entries: kept });
  else await ref.delete();
}
for (const uid of uids) await db.recursiveDelete(db.collection('users').doc(uid));
await admin.auth().deleteUsers(uids);
console.log(`Deleted ${seen.size} documents, ${uids.length} profiles and ${uids.length} accounts.`);
