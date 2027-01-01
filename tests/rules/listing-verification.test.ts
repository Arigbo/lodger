import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

/**
 * firestore.rules for the publish gate, reports and landlord verification
 * (docs/listing-verification.md). Run with `npm run test:rules`.
 */

let env: RulesTestEnvironment;

const landlord = 'landlord1';
const tenant = 'tenant1';
const other = 'other1';

const listing = {
  landlordId: landlord,
  title: 'Self contain near UNILAG',
  description: 'A bright room',
  price: 450000,
  currency: 'NGN',
  rentPeriod: 'year',
  location: { address: '1 Road', city: 'Lagos', state: 'Lagos', country: 'Nigeria', zip: '', school: 'University of Lagos', lat: 6.5, lng: 3.39 },
  images: ['a', 'b', 'c'],
  status: 'available',
  bedrooms: 1,
  amenities: ['Wi-Fi'],
  moderationStatus: 'live',
};

const as = (uid: string, verified = true) => env.authenticatedContext(uid, { email: `${uid}@example.com`, email_verified: verified }).firestore();
const admin = () => env.authenticatedContext('adminUid', { email: 'admin@lodger.com', email_verified: true }).firestore();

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
    await setDoc(doc(db, 'properties/p1'), listing);
    await setDoc(doc(db, 'properties/held'), { ...listing, moderationStatus: 'in_review' });
    // A listing from before the publish gate: no moderationStatus.
    const { moderationStatus: _legacy, ...legacy } = listing;
    void _legacy;
    await setDoc(doc(db, 'properties/legacy'), { ...legacy, currentTenantId: tenant, status: 'occupied' });
    await setDoc(doc(db, 'users', landlord), { name: 'Lan', role: 'landlord' });
    await setDoc(doc(db, 'reports/r1'), { propertyId: 'p1', reporterId: other, status: 'pending' });
    await setDoc(doc(db, 'listingChecks/p1'), { status: 'live' });
    await setDoc(doc(db, 'verificationRequests/v1'), { userId: landlord, status: 'pending' });
    await setDoc(doc(db, 'verificationRequests/v2'), { userId: other, status: 'pending' });
  });
});

describe('properties', () => {
  it('stay publicly readable, including listings from before the gate', async () => {
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'properties/p1')));
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'properties/legacy')));
  });

  it('can no longer be created by browsers, even with 3+ photos', async () => {
    await assertFails(setDoc(doc(as(landlord), 'properties/new1'), { ...listing }));
    await assertFails(setDoc(doc(as(landlord), 'properties/new2'), { ...listing, moderationStatus: 'in_review' }));
  });

  it('keep moderation fields server-only', async () => {
    await assertFails(updateDoc(doc(as(landlord), 'properties/held'), { moderationStatus: 'live' }));
    await assertFails(updateDoc(doc(as(landlord), 'properties/p1'), { moderationStatus: 'in_review' }));
    await assertFails(updateDoc(doc(as(landlord), 'properties/p1'), { verification: { decidedBy: 'admin' } }));
    await assertFails(updateDoc(doc(as(landlord), 'properties/p1'), { landlordVerifiedAt: '2027-01-01' }));
  });

  it('send price, address, photos, videos and text through the gate', async () => {
    for (const change of [{ price: 5000 }, { location: { ...listing.location, lat: 9 } }, { images: ['a', 'b', 'c', 'd'] }, { videos: ['v'] }, { title: 'x' }, { description: 'Call 0803…' }, { rules: ['x'] }, { landlordId: other }]) {
      await assertFails(updateDoc(doc(as(landlord), 'properties/p1'), change));
    }
  });

  it('send payment terms through the publish route too', async () => {
    await assertFails(updateDoc(doc(as(landlord), 'properties/p1'), { monthlyInstalments: true }));
    // A tenant releasing the home can't change them on the way out either.
    await assertFails(updateDoc(doc(as(tenant), 'properties/legacy'), { status: 'available', currentTenantId: null, leaseStartDate: null, monthlyInstalments: true }));
    await assertSucceeds(updateDoc(doc(admin(), 'properties/p1'), { monthlyInstalments: true }));
  });

  it('let the landlord edit everything else', async () => {
    await assertSucceeds(updateDoc(doc(as(landlord), 'properties/p1'), { bedrooms: 2, amenities: ['Wi-Fi', 'Borehole water'], status: 'occupied', updatedAt: 'now' }));
  });

  it("don't let other users edit", async () => {
    await assertFails(updateDoc(doc(as(other), 'properties/p1'), { bedrooms: 2 }));
  });

  it('let the current tenant release the home, and nothing else', async () => {
    await assertSucceeds(updateDoc(doc(as(tenant), 'properties/legacy'), { status: 'available', currentTenantId: null, leaseStartDate: null }));
  });

  it('let a landlord delete their listing', async () => {
    await assertSucceeds(deleteDoc(doc(as(landlord), 'properties/p1')));
  });

  it('let admins set the moderation state', async () => {
    await assertSucceeds(updateDoc(doc(admin(), 'properties/p1'), { moderationStatus: 'rejected' }));
  });
});

describe('listingChecks and reports', () => {
  it('are hidden from landlords and students', async () => {
    await assertFails(getDoc(doc(as(landlord), 'listingChecks/p1')));
    await assertFails(setDoc(doc(as(landlord), 'listingChecks/p2'), { status: 'live' }));
    await assertFails(getDoc(doc(as(other), 'reports/r1')));
    await assertFails(setDoc(doc(as(other), 'reports/r2'), { propertyId: 'p1', reporterId: other }));
    await assertFails(getDoc(doc(as(landlord), 'listingPhotoIndex/0_abcd')));
  });

  it('are open to admins', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'listingChecks/p1')));
    await assertSucceeds(getDoc(doc(admin(), 'reports/r1')));
  });
});

describe('verificationRequests', () => {
  it('owners read their own, not others', async () => {
    await assertSucceeds(getDoc(doc(as(landlord), 'verificationRequests/v1')));
    await assertFails(getDoc(doc(as(landlord), 'verificationRequests/v2')));
  });
  it('only the server writes them', async () => {
    await assertFails(setDoc(doc(as(landlord), 'verificationRequests/v3'), { userId: landlord, status: 'pending' }));
    await assertFails(updateDoc(doc(as(landlord), 'verificationRequests/v1'), { status: 'approved' }));
  });
});

describe('users', () => {
  it("can't give themselves the Verified landlord badge or clear upheld reports", async () => {
    await assertFails(updateDoc(doc(as(landlord), 'users', landlord), { verifiedLandlord: { checkedAt: '2027-01-01' } }));
    await assertFails(setDoc(doc(as('newbie'), 'users/newbie'), { name: 'N', role: 'landlord', verifiedLandlord: { checkedAt: 'x' } }));
    await assertFails(setDoc(doc(as(landlord), `users/${landlord}/private/details`), { upheldReports: 0 }));
    await assertSucceeds(updateDoc(doc(as(landlord), 'users', landlord), { bio: 'Hello' }));
  });
});
