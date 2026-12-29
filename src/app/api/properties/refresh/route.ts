import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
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
  return NextResponse.json({ ok: true });
});
