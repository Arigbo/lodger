import { NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/server/api';
import { requireAdmin } from '@/lib/server/admins';
import { getAdminDb } from '@/firebase/admin';
import { PRIVATE_COLLECTION, PRIVATE_DOC_ID } from '@/lib/user-fields';

export const dynamic = 'force-dynamic';

/**
 * Everything the pilot dashboard needs: listings with their check status, and
 * how sign-ups heard about Lodger (for cost per student by channel).
 */
export const GET = withApiHandler(async (request: Request) => {
  await requireAdmin(request);
  const db = getAdminDb();
  const [properties, users, privateDocs, transactions] = await Promise.all([
    db.collection('properties').get(),
    db.collection('users').select('role', 'createdAt', 'name', 'deleted').get(),
    // "How did you hear about Lodger?" is kept in each user's private details.
    db.collectionGroup(PRIVATE_COLLECTION).select('referralSource', 'referralDetail').get(),
    db.collection('transactions').where('paymentMethod', '==', 'Paystack').get(),
  ]);
  const referrals = new Map(
    privateDocs.docs
      .filter((d) => d.id === PRIVATE_DOC_ID && d.ref.parent.parent)
      .map((d) => [d.ref.parent.parent!.id, d]),
  );

  const names = new Map(users.docs.map((u) => [u.id, (u.get('name') as string) || 'Unknown']));
  const listings = properties.docs
    .filter((p) => !p.get('archived'))
    .map((p) => ({
      id: p.id,
      title: (p.get('title') as string) || 'Untitled',
      address: [p.get('location.address'), p.get('location.city')].filter(Boolean).join(', '),
      school: (p.get('location.school') as string) || '',
      landlordName: names.get(p.get('landlordId')) || 'Unknown',
      status: p.get('status') as string,
      checkedAt: (p.get('checkedAt') as string) || null,
      checkNote: (p.get('checkNote') as string) || '',
    }))
    .sort((a, b) => Number(Boolean(a.checkedAt)) - Number(Boolean(b.checkedAt)) || a.title.localeCompare(b.title));

  const sources: Record<string, { students: number; landlords: number }> = {};
  const ambassadors: Record<string, number> = {};
  for (const u of users.docs) {
    if (u.get('deleted')) continue;
    const role = u.get('role');
    if (role !== 'student' && role !== 'landlord') continue;
    const referral = referrals.get(u.id);
    const source = (referral?.get('referralSource') as string) || 'not asked';
    sources[source] ??= { students: 0, landlords: 0 };
    sources[source][role === 'student' ? 'students' : 'landlords'] += 1;
    const detail = ((referral?.get('referralDetail') as string) || '').trim();
    if (source === 'ambassador' && detail) ambassadors[detail] = (ambassadors[detail] || 0) + 1;
  }

  const completed = transactions.docs.filter((t) => t.get('status') === 'Completed');
  const payments = {
    count: completed.length,
    total: completed.reduce((sum, t) => sum + (Number(t.get('amount')) || 0), 0),
    fees: completed.reduce((sum, t) => sum + (Number(t.get('platformFee')) || 0), 0),
  };

  return NextResponse.json({ listings, sources, ambassadors, payments });
});
