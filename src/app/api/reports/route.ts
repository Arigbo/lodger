import { NextResponse } from 'next/server';
import { getAdminDb } from '@/firebase/admin';
import { isListingReportReason, MAX_REPORT_NOTE, type ListingReport } from '@/lib/listing-reports';
import { ApiError, readJson, requireUser, withApiHandler } from '@/lib/server/api';
import { isDocId } from '@/lib/server/listing-cache';
import { checkRateLimit, reportRateLimit } from '@/lib/server/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * "Report this listing", from a listing page or a chat. Signed-in users only,
 * rate limited, one open report per person per listing. Reports are written
 * with the Admin SDK to `reports` (firestore.rules: admins only) and shown in
 * lodger-admin's review queue; the landlord is never told who reported.
 */
export const POST = withApiHandler(async (request: Request) => {
  const { uid } = await requireUser(request);
  const { propertyId, reason, note, source } = await readJson<{ propertyId?: unknown; reason?: unknown; note?: unknown; source?: unknown }>(request);
  if (!isDocId(propertyId)) throw new ApiError(400, 'Which listing are you reporting?');
  if (!isListingReportReason(reason)) throw new ApiError(400, 'Choose a reason.');
  const text = typeof note === 'string' ? note.trim().slice(0, MAX_REPORT_NOTE) : '';

  const limit = await checkRateLimit(reportRateLimit, uid);
  if (!limit.success) throw new ApiError(429, "You've sent several reports in the last hour. Please try again later.");

  const db = getAdminDb();
  const property = await db.collection('properties').doc(propertyId).get();
  if (!property.exists) throw new ApiError(404, 'This listing no longer exists.');
  const landlordId = property.get('landlordId') as string;
  if (landlordId === uid) throw new ApiError(400, "You can't report your own listing.");

  const ref = db.collection('reports').doc(`${propertyId}_${uid}`);
  const existing = await ref.get();
  if (existing.exists && existing.get('status') === 'pending') {
    return NextResponse.json({ ok: true, alreadyReported: true });
  }
  const report: Omit<ListingReport, 'id'> = {
    propertyId,
    propertyTitle: String(property.get('title') ?? '').slice(0, 200),
    landlordId,
    reporterId: uid,
    reason,
    note: text,
    source: source === 'chat' ? 'chat' : 'listing',
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  await ref.set(report);
  return NextResponse.json({ ok: true });
});
