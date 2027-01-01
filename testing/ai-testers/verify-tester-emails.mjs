/**
 * Marks the AI testers' email addresses as verified on the REAL Firebase
 * project, standing in for clicking the emailed link: @testers.lodger has no
 * inbox. Touches only accounts whose email ends in @testers.lodger.
 *
 *   node testing/ai-testers/verify-tester-emails.mjs
 */
import admin from 'firebase-admin';

const DOMAIN = '@testers.lodger';
const { FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: clientEmail, FIREBASE_PRIVATE_KEY: key } = process.env;
if (!projectId || !clientEmail || !key) {
  console.error('Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.');
  process.exit(1);
}
admin.initializeApp({ credential: admin.credential.cert({ projectId, clientEmail, privateKey: key.replace(/\\n/g, '\n') }) });

let pageToken;
const done = [];
do {
  const page = await admin.auth().listUsers(1000, pageToken);
  for (const u of page.users) {
    if (!u.email?.toLowerCase().endsWith(DOMAIN) || u.emailVerified) continue;
    await admin.auth().updateUser(u.uid, { emailVerified: true });
    done.push(u.email);
  }
  pageToken = page.pageToken;
} while (pageToken);
console.log(done.length ? `Verified: ${done.join(', ')}` : 'No unverified tester accounts.');
