import { NextResponse } from 'next/server';
import type { Query } from 'firebase-admin/firestore';
import { ApiError, requireProfile, requireUser, withApiHandler } from '@/lib/server/api';
import { getAdminAuth, getAdminDb } from '@/firebase/admin';

export const dynamic = 'force-dynamic';

/** Leases in these states still bind both parties, so the account must stay open. */
const OPEN_LEASE_STATUSES = new Set(['active', 'pending', 'terminating']);

async function deleteAll(query: Query) {
  const snap = await query.get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = getAdminDb().batch();
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

/**
 * Deletes the caller's account (the right to erasure in the privacy policy).
 *
 * - Refused while a lease is active, pending or ending.
 * - Removes rental applications, notifications, listing drafts and listings. A listing with
 *   lease history is hidden instead, so former tenants keep their records.
 * - Deletes the private details (email, phone, legal name, payout account,
 *   bookmarks) and replaces the public profile with a "Deleted user" stub:
 *   past leases, payments and messages still point at this id, and payment
 *   records are kept as the privacy policy says.
 * - Finally deletes the Firebase Auth user, which signs the person out everywhere.
 */
export const POST = withApiHandler(async (request: Request) => {
  const { uid } = await requireUser(request);
  const { ref, privateRef, profile } = await requireProfile(uid);
  const db = getAdminDb();
  const leases = db.collection('leaseAgreements');

  const [asTenant, asLandlord] = await Promise.all([
    leases.where('tenantId', '==', uid).get(),
    leases.where('landlordId', '==', uid).get(),
  ]);
  const open = [...asTenant.docs, ...asLandlord.docs].some((d) => OPEN_LEASE_STATUSES.has(d.get('status')));
  if (open) {
    throw new ApiError(
      409,
      'You have an active or pending lease. End it first, or email support to close your account.',
      'open_lease',
    );
  }

  await deleteAll(db.collection('rentalApplications').where('tenantId', '==', uid));
  await deleteAll(db.collection('rentalApplications').where('landlordId', '==', uid));
  await deleteAll(db.collection('notifications').where('userId', '==', uid));
  await deleteAll(db.collection('propertyDrafts').where('landlordId', '==', uid));

  const leasedPropertyIds = new Set(asLandlord.docs.map((d) => d.get('propertyId')).filter(Boolean));
  const properties = await db.collection('properties').where('landlordId', '==', uid).get();
  for (const p of properties.docs) {
    if (leasedPropertyIds.has(p.id)) {
      await p.ref.update({ status: 'occupied', archived: true });
    } else {
      await p.ref.delete();
    }
  }

  await privateRef.delete();
  await ref.set({
    id: uid,
    name: 'Deleted user',
    profileImageUrl: '',
    role: profile.role,
    deleted: true,
    deletedAt: new Date().toISOString(),
  });

  try {
    await getAdminAuth().deleteUser(uid);
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/user-not-found') throw error;
  }

  return NextResponse.json({ success: true });
});
