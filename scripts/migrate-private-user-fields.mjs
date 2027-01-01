/**
 * One-off migration: moves private fields off the public user profile.
 *
 * Public profiles (`users/{uid}`) are readable by every signed-in user, so
 * email, phone, legal name, Stripe details, moderation flags and bookmarks
 * now live in `users/{uid}/private/details` (owner, admins and the server
 * only). For every user this script:
 *   1. copies those fields into the private document (a value already there
 *      wins, since the app writes it there now),
 *   2. deletes them from the public profile,
 *   3. sets the public `acceptsCardPayments` flag for landlords with a Stripe
 *      account, which replaces tenants reading the account id.
 * It then lists open leases whose landlord and tenant have no rental
 * application between them: those two won't see each other's contact
 * details in the app (see src/lib/contacts.ts).
 *
 * It is safe to run more than once. It changes nothing unless you pass --write.
 *
 *   # Local emulators
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/migrate-private-user-fields.mjs [--write]
 *
 *   # A real project (service account with Firestore access)
 *   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json \
 *     node scripts/migrate-private-user-fields.mjs --project <project-id> [--write]
 *   # or FIREBASE_SERVICE_ACCOUNT='<service account JSON>' (as the app uses)
 *
 * Deploy the new firestore.rules (npm run deploy:rules) together with the
 * app, then run this with --write.
 */
import admin from 'firebase-admin';

// Keep in sync with src/lib/user-fields.ts.
const PRIVATE_FIELDS = ['email', 'phone', 'legalName', 'stripeAccountId', 'stripeDetailsSubmitted', 'banned', 'bookmarkedPropertyIds', 'paystackSubaccountCode', 'payoutAccount', 'referralSource', 'referralDetail'];
const OPEN_LEASE_STATUSES = new Set(['active', 'pending', 'terminating']);
const PAGE_SIZE = 200;

const args = process.argv.slice(2);
const write = args.includes('--write');
const projectArg = args.includes('--project') ? args[args.indexOf('--project') + 1] : undefined;

function initialize() {
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    admin.initializeApp({ projectId: projectArg || process.env.GCLOUD_PROJECT || 'demo-lodger' });
    return `emulator ${process.env.FIRESTORE_EMULATOR_HOST}`;
  }
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount), projectId: projectArg || serviceAccount.project_id });
    return `project ${projectArg || serviceAccount.project_id}`;
  }
  if (!projectArg) throw new Error('Pass --project <project-id> (or set FIRESTORE_EMULATOR_HOST for the emulators).');
  admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: projectArg });
  return `project ${projectArg}`;
}

const target = initialize();
const db = admin.firestore();
const { FieldValue, FieldPath } = admin.firestore;

console.log(`${write ? 'Migrating' : 'Dry run (pass --write to apply)'}: ${target}\n`);

const stats = { users: 0, moved: 0, cardFlag: 0, unchanged: 0 };
let last;

for (;;) {
  let page = db.collection('users').orderBy(FieldPath.documentId()).limit(PAGE_SIZE);
  if (last) page = page.startAfter(last);
  const snap = await page.get();
  if (snap.empty) break;
  last = snap.docs[snap.docs.length - 1];

  const privateSnaps = await db.getAll(...snap.docs.map((d) => d.ref.collection('private').doc('details')));
  const batch = db.batch();
  let writes = 0;

  snap.docs.forEach((userDoc, i) => {
    stats.users++;
    const data = userDoc.data();
    const existingPrivate = privateSnaps[i].data() ?? {};
    const privateUpdate = {};
    const publicUpdate = {};

    for (const field of PRIVATE_FIELDS) {
      if (!(field in data)) continue;
      publicUpdate[field] = FieldValue.delete();
      // Deleted accounts keep no private details.
      if (!data.deleted && existingPrivate[field] === undefined && data[field] !== null && data[field] !== '') {
        privateUpdate[field] = data[field];
      }
    }

    const stripeAccountId = existingPrivate.stripeAccountId ?? data.stripeAccountId;
    if (stripeAccountId && data.acceptsCardPayments !== true && !data.deleted) {
      publicUpdate.acceptsCardPayments = true;
      stats.cardFlag++;
    }

    const fieldsMoved = Object.keys(publicUpdate).filter((k) => k !== 'acceptsCardPayments');
    if (fieldsMoved.length === 0 && !publicUpdate.acceptsCardPayments) {
      stats.unchanged++;
      return;
    }
    if (fieldsMoved.length > 0) {
      stats.moved++;
      console.log(`  ${userDoc.id}: move ${fieldsMoved.join(', ')}${publicUpdate.acceptsCardPayments ? ' (+ acceptsCardPayments)' : ''}`);
    } else {
      console.log(`  ${userDoc.id}: set acceptsCardPayments`);
    }

    if (Object.keys(privateUpdate).length > 0) {
      batch.set(privateSnaps[i].ref, privateUpdate, { merge: true });
      writes++;
    }
    batch.update(userDoc.ref, publicUpdate);
    writes++;
  });

  if (write && writes > 0) await batch.commit();
}

console.log(
  `\n${stats.users} users: ${stats.moved} with private fields ${write ? 'moved' : 'to move'}, ` +
    `${stats.cardFlag} card-payment flags ${write ? 'set' : 'to set'}, ${stats.unchanged} already done.`,
);

// Report open leases with no application linking the two parties.
const applications = await db.collection('rentalApplications').select('tenantId', 'landlordId').get();
const linked = new Set(applications.docs.map((d) => `${d.get('landlordId')}|${d.get('tenantId')}`));
const leases = await db.collection('leaseAgreements').select('tenantId', 'landlordId', 'status').get();
const unlinked = leases.docs.filter(
  (d) => OPEN_LEASE_STATUSES.has(d.get('status')) && !linked.has(`${d.get('landlordId')}|${d.get('tenantId')}`),
);
if (unlinked.length > 0) {
  console.log(
    `\n${unlinked.length} open lease(s) have no rental application between landlord and tenant, so they ` +
      `won't see each other's email or phone in the app:`,
  );
  for (const d of unlinked.slice(0, 50)) console.log(`  lease ${d.id}: landlord ${d.get('landlordId')}, tenant ${d.get('tenantId')}`);
}
