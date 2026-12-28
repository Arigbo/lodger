import { NextResponse } from 'next/server';
import { ApiError, readJson, requireUser, withApiHandler } from '@/lib/server/api';
import { recordStripePayment } from '@/lib/server/payments';
import { getStripe } from '@/lib/server/stripe';

export const dynamic = 'force-dynamic';

/**
 * Records a card payment as soon as checkout succeeds, so it shows without
 * waiting for the webhook. The amount and status come from Stripe, never from
 * the browser.
 */
export const POST = withApiHandler(async (request: Request) => {
  const { uid } = await requireUser(request);
  const { paymentIntentId } = await readJson<{ paymentIntentId?: unknown }>(request);
  if (typeof paymentIntentId !== 'string' || !/^pi_[A-Za-z0-9]+$/.test(paymentIntentId)) {
    throw new ApiError(400, 'Invalid payment.');
  }

  const intent = await getStripe().paymentIntents.retrieve(paymentIntentId);
  // `tenantId` is set by our server when the PaymentIntent is created.
  if (intent.metadata.tenantId !== uid) throw new ApiError(403, 'This payment belongs to another account.');
  if (intent.status !== 'succeeded') throw new ApiError(409, 'This payment has not completed yet.');

  return NextResponse.json({ transactionId: await recordStripePayment(intent) });
});
