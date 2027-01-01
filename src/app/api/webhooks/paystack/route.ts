import { NextResponse } from 'next/server';
import { isValidWebhookSignature, type VerifiedTransaction } from '@/lib/server/paystack';
import { recordPaystackPayment } from '@/lib/server/rent-payments';

export const dynamic = 'force-dynamic';

/**
 * Paystack's webhook: records a payment even if the tenant closed the tab
 * before returning to Lodger. Set this URL in the Paystack dashboard
 * (Settings > API Keys & Webhooks): https://<your domain>/api/webhooks/paystack
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!isValidWebhookSignature(raw, request.headers.get('x-paystack-signature'))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let event: { event?: string; data?: VerifiedTransaction };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  if (event.event === 'charge.success' && event.data) {
    try {
      const result = await recordPaystackPayment(event.data);
      if (!result.recorded) console.warn(`Paystack charge ${event.data.reference} not recorded: ${result.reason}`);
    } catch (error) {
      // 500 makes Paystack retry the delivery.
      console.error('Failed to record Paystack payment:', error);
      return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
    }
  }
  return NextResponse.json({ received: true });
}
