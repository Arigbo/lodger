import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { ApiError, readJson, withApiHandler } from '@/lib/server/api';
import { sendHomeAlertsForListing } from '@/lib/server/home-alerts';
import { isDocId, revalidateListingPages } from '@/lib/server/listing-cache';

export const dynamic = 'force-dynamic';

/**
 * Called by lodger-admin after a reviewer approves, rejects or holds a
 * listing, or verifies a landlord, so the public pages change straight away
 * (otherwise they catch up within 15 minutes). Authenticated with the shared
 * secret in LISTING_REFRESH_SECRET, sent as `x-lodger-admin-secret`; set the
 * same value in both apps.
 *
 * Body: `{ propertyId?, live? }`. With `live: true` students whose home
 * alert matches the listing are notified (once per listing).
 */
function secretMatches(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const POST = withApiHandler(async (request: Request) => {
  const expected = process.env.LISTING_REFRESH_SECRET;
  if (!expected || expected.length < 16) throw new ApiError(503, 'Listing refresh is not configured (LISTING_REFRESH_SECRET).');
  if (!secretMatches(request.headers.get('x-lodger-admin-secret'), expected)) throw new ApiError(401, 'Not allowed.');

  const { propertyId, live } = await readJson<{ propertyId?: unknown; live?: unknown }>(request);
  const id = isDocId(propertyId) ? propertyId : null;
  revalidateListingPages(id);
  let alerted = 0;
  if (id && live === true) {
    try {
      const result = await sendHomeAlertsForListing(id, null);
      if ('sent' in result) alerted = result.sent;
    } catch (error) {
      console.error('Home alerts failed:', error);
    }
  }
  return NextResponse.json({ ok: true, alerted });
});
