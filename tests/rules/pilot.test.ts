import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

/**
 * firestore.rules for the pilot features: Paystack payout accounts, the
 * "How did you hear about Lodger?" answer and the "Visited by Lodger" mark.
 * Run with `npm run test:rules`.
 */

let env: RulesTestEnvironment;
const landlord = 'landlord1';
const other = 'other1';
const as = (uid: string) => env.authenticatedContext(uid, { email: `${uid}@example.com`, email_verified: true }).firestore();
const admin = () => env.authenticatedContext('adminUid', { email: 'admin@lodger.com', email_verified: true }).firestore();
const payoutAccount = { bankName: 'Zenith Bank', accountName: 'LAN DLORD', last4: '0001' };

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-lodger-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', landlord), { name: 'Lan', role: 'landlord' });
    await setDoc(doc(db, `users/${landlord}/private/details`), { email: 'lan@example.com', referralSource: 'flyer' });
    await setDoc(doc(db, 'properties/p1'), { landlordId: landlord, title: 'Room', price: 450000, currency: 'NGN', status: 'available', moderationStatus: 'live' });
  });
});

describe('Paystack payout accounts', () => {
  it("can't be set or changed by the landlord, publicly or privately", async () => {
    await assertFails(updateDoc(doc(as(landlord), 'users', landlord), { acceptsPaystack: true }));
    await assertFails(updateDoc(doc(as(landlord), 'users', landlord), { paystackSubaccountCode: 'ACCT_x' }));
    await assertFails(updateDoc(doc(as(landlord), `users/${landlord}/private/details`), { paystackSubaccountCode: 'ACCT_x' }));
    await assertFails(updateDoc(doc(as(landlord), `users/${landlord}/private/details`), { payoutAccount }));
    await assertFails(setDoc(doc(as('newbie'), 'users/newbie'), { name: 'N', role: 'landlord', acceptsPaystack: true }));
  });

  it('can be set by admins and the server', async () => {
    await assertSucceeds(updateDoc(doc(admin(), 'users', landlord), { acceptsPaystack: true }));
    await assertSucceeds(updateDoc(doc(admin(), `users/${landlord}/private/details`), { payoutAccount }));
  });
});

describe('How did you hear about Lodger', () => {
  it('is saved privately by the new user and hidden from others', async () => {
    await assertSucceeds(
      setDoc(doc(as('newbie'), 'users/newbie/private/details'), { email: 'n@example.com', referralSource: 'ambassador', referralDetail: 'Ada' }),
    );
    await assertSucceeds(getDoc(doc(as(landlord), `users/${landlord}/private/details`)));
    await assertFails(getDoc(doc(as(other), `users/${landlord}/private/details`)));
  });

  it("isn't allowed on the public profile", async () => {
    await assertFails(setDoc(doc(as('newbie'), 'users/newbie'), { name: 'N', role: 'student', referralSource: 'flyer' }));
  });
});

describe('Visited by Lodger', () => {
  it("can't be set by the landlord", async () => {
    await assertFails(updateDoc(doc(as(landlord), 'properties/p1'), { checkedAt: '2027-01-01' }));
    await assertFails(updateDoc(doc(as(landlord), 'properties/p1'), { checkNote: 'Looks good' }));
  });

  it('can be set by admins', async () => {
    await assertSucceeds(updateDoc(doc(admin(), 'properties/p1'), { checkedAt: '2027-01-01', checkedBy: 'adminUid' }));
  });
});
