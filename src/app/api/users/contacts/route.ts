import { NextResponse } from 'next/server';
import { getAdminDb } from '@/firebase/admin';
import { ApiError, readJson, requireUser, withApiHandler } from '@/lib/server/api';
import { isAdmin } from '@/lib/server/admins';
import { getPrivateDetails } from '@/lib/server/users';
import { contactUnlockedBy, MAX_CONTACT_IDS, parseContactIds } from '@/lib/contacts';
import type { RentalApplication, UserContactDetails } from '@/types';

export const dynamic = 'force-dynamic';

/** The subset of `ids` whose contact details `uid` may see (see src/lib/contacts.ts). */
async function linkedUserIds(uid: string, ids: string[]): Promise<Set<string>> {
  const applications = getAdminDb().collection('rentalApplications');
  const fields = ['tenantId', 'landlordId', 'status'];
  const snaps = await Promise.all([
    applications.where('landlordId', '==', uid).select(...fields).get(),
    applications.where('tenantId', '==', uid).select(...fields).get(),
  ]);

  const wanted = new Set(ids);
  const linked = new Set<string>();
  for (const snap of snaps) {
    for (const doc of snap.docs) {
      const other = contactUnlockedBy(uid, doc.data() as RentalApplication);
      if (other && wanted.has(other)) linked.add(other);
    }
  }
  return linked;
}

/**
 * Returns the email, phone and legal name of the requested users that the
 * caller is renting with (or applied to, or received an application from).
 * Users the caller has no link to are left out of `contacts`.
 *
 * Body: `{ ids: string[] }` (at most 50).
 */
export const POST = withApiHandler(async (request: Request) => {
  const { uid, email, email_verified } = await requireUser(request);
  const body = await readJson<{ ids?: unknown }>(request);
  const ids = parseContactIds(body.ids, uid);
  if (!ids) throw new ApiError(400, `ids must be a list of up to ${MAX_CONTACT_IDS} user ids.`);
  if (ids.length === 0) return NextResponse.json({ contacts: {} });

  const allowed = (await isAdmin(uid, email, email_verified)) ? new Set(ids) : await linkedUserIds(uid, ids);
  const details = await getPrivateDetails([...allowed]);

  const contacts: Record<string, UserContactDetails> = {};
  for (const [id, d] of details) {
    contacts[id] = {
      ...(d.email ? { email: d.email } : {}),
      ...(d.phone ? { phone: d.phone } : {}),
      ...(d.legalName ? { legalName: d.legalName } : {}),
    };
  }

  return NextResponse.json({ contacts }, { headers: { 'Cache-Control': 'private, no-store' } });
});
