import { NextResponse } from 'next/server';
import { getAdminDb } from '@/firebase/admin';
import { ApiError, requireUser, withApiHandler } from '@/lib/server/api';
import { sendHomeAlertsForListing } from '@/lib/server/home-alerts';
import { isDocId, revalidateListingPages } from '@/lib/server/listing-cache';

export const dynamic = 'force-dynamic';

/**
 * Expires the shared listing cache (src/lib/data/properties.ts) so a landlord's
 * new or edited listing shows on the public pages straight away instead of at
 * the next scheduled refresh. Only landlords may call it.
 *
 * Body: `{ propertyId?, published? }`. With `published: true`, students whose
 * home alert matches the listing get an in-app notification (once per listing,
 * and only once it is live; see src/lib/server/home-alerts.ts). Publishing
 * itself now goes through POST /api/properties/publish, which refreshes and
 * sends alerts on its own; this route remains for edits that skip the checks
 * (videos, amenities, availability).
 */
export const POST = withApiHandler(async (request: Request) => {
  const { uid } = await requireUser(request);
  const profile = await getAdminDb().collection('users').doc(uid).get();
  if (profile.get('role') !== 'landlord') throw new ApiError(403, 'Only landlords can refresh listings.');
  const body = (await request.json().catch(() => ({}))) as { propertyId?: unknown; published?: unknown };
  const id = isDocId(body.propertyId) ? body.propertyId : null;
  revalidateListingPages(id);
  if (id && body.published === true) {
    // Alerts are extra: a failure here must not fail the cache refresh.
    try {
      const result = await sendHomeAlertsForListing(id, uid);
      if ('sent' in result && result.sent > 0) console.info(`Home alerts: notified ${result.sent} student(s) about ${id}.`);
    } catch (error) {
      console.error('Home alerts failed:', error);
    }
  }
  return NextResponse.json({ ok: true });
});
