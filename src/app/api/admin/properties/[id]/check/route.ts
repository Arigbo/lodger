import { NextResponse } from 'next/server';
import { ApiError, readJson, withApiHandler } from '@/lib/server/api';
import { requireAdmin } from '@/lib/server/admins';
import { getAdminDb } from '@/firebase/admin';

export const dynamic = 'force-dynamic';

type Body = { checked?: boolean; note?: string };

/** Marks a listing as checked in person (or removes the mark). Admins only. */
export const POST = withApiHandler(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const { uid } = await requireAdmin(request);
  const { id } = await context.params;
  const { checked, note = '' } = await readJson<Body>(request);
  if (typeof checked !== 'boolean') throw new ApiError(400, 'Say whether the listing is checked.');

  const ref = getAdminDb().collection('properties').doc(id);
  if (!(await ref.get()).exists) throw new ApiError(404, 'Listing not found.');

  const update = checked
    ? { checkedAt: new Date().toISOString(), checkedBy: uid, checkNote: note.trim().slice(0, 500) || null }
    : { checkedAt: null, checkedBy: null, checkNote: note.trim().slice(0, 500) || null };
  await ref.update(update);
  return NextResponse.json({ ok: true, checkedAt: update.checkedAt });
});
