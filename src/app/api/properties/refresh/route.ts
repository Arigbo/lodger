import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { getAdminDb } from '@/firebase/admin';
import { ApiError, requireUser, withApiHandler } from '@/lib/server/api';

export const dynamic = 'force-dynamic';

/**
 * Expires the shared listing cache (src/lib/data/properties.ts) so a landlord's
 * new or edited listing shows on the public pages straight away instead of at
 * the next scheduled refresh. Only landlords may call it.
 */
export const POST = withApiHandler(async (request: Request) => {
  const { uid } = await requireUser(request);
  const profile = await getAdminDb().collection('users').doc(uid).get();
  if (profile.get('role') !== 'landlord') throw new ApiError(403, 'Only landlords can refresh listings.');
  revalidateTag('properties', { expire: 0 });
  // The browse and listing pages are pre-built: drop those copies too, so the
  // very next visitor gets a fresh page rather than the old one while it rebuilds
  // (testers saw a new listing missing from search, and old photos, for a while).
  const body = (await request.json().catch(() => ({}))) as { propertyId?: unknown };
  const id = typeof body.propertyId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(body.propertyId) ? body.propertyId : null;
  for (const path of ['/', '/properties', '/student/properties']) revalidatePath(path);
  if (id) {
    revalidatePath(`/properties/${id}`);
    revalidatePath(`/student/properties/${id}`);
  }
  return NextResponse.json({ ok: true });
});
