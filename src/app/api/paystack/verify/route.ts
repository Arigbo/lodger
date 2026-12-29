import { NextResponse } from 'next/server';
import { ApiError, requireUser, withApiHandler } from '@/lib/server/api';
import { verifyTransaction } from '@/lib/server/paystack';
import { recordPaystackPayment } from '@/lib/server/rent-payments';

export const dynamic = 'force-dynamic';

/**
 * Called by the page Paystack returns the tenant to. Asks Paystack for the
 * payment's real status (the browser's word is not enough) and records it.
 */
export const GET = withApiHandler(async (request: Request) => {
  const { uid } = await requireUser(request);
  const reference = new URL(request.url).searchParams.get('reference') || '';
  if (!/^[\w.=-]{6,100}$/.test(reference)) throw new ApiError(400, 'Invalid payment reference.');

  const tx = await verifyTransaction(reference);
  const meta = typeof tx.metadata === 'string' ? safeParse(tx.metadata) : tx.metadata;
  if (!meta || meta.tenantId !== uid) throw new ApiError(404, 'Payment not found.');

  if (tx.status !== 'success') {
    return NextResponse.json({ status: tx.status, propertyId: meta.propertyId ?? null });
  }

  const result = await recordPaystackPayment(tx);
  if (!result.recorded) throw new ApiError(400, result.reason);
  return NextResponse.json({
    status: 'success',
    amount: result.amount,
    currency: result.currency,
    type: result.metadata.type,
    months: result.metadata.months,
    propertyId: result.metadata.propertyId,
    leaseId: result.metadata.leaseId,
  });
});

function safeParse(value: string): Record<string, unknown> | null {
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return null;
  }
}
