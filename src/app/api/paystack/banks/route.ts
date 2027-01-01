import { NextResponse } from 'next/server';
import { requireUser, withApiHandler } from '@/lib/server/api';
import { listBanks } from '@/lib/server/paystack';

export const dynamic = 'force-dynamic';

/** Nigerian banks a landlord can choose for payouts. */
export const GET = withApiHandler(async (request: Request) => {
  await requireUser(request);
  const banks = await listBanks();
  return NextResponse.json({ banks: banks.map(({ name, code }) => ({ name, code })) });
});
