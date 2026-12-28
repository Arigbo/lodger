import 'server-only';
import type Stripe from 'stripe';
import { getAdminDb } from '@/firebase/admin';

/**
 * Records a successful card payment, exactly once per PaymentIntent.
 *
 * Both the checkout (as soon as the card is charged) and the Stripe webhook
 * (which can be delivered more than once) call this. The document ID comes
 * from the PaymentIntent, so whichever arrives first creates the record and
 * the rest change nothing.
 *
 * Returns the transaction's ID.
 */
export async function recordStripePayment(intent: Stripe.PaymentIntent): Promise<string> {
  const { landlordId, tenantId, propertyId, leaseId, type, months, currency } = intent.metadata;
  const db = getAdminDb();
  const ref = db.collection('transactions').doc(`stripe_${intent.id}`);

  await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return;
    tx.set(ref, {
      landlordId: landlordId ?? null,
      tenantId: tenantId ?? null,
      propertyId: propertyId ?? null,
      ...(leaseId ? { leaseId } : {}),
      amount: intent.amount / 100,
      currency: currency || intent.currency.toUpperCase(),
      months: parseInt(months ?? '1', 10) || 1,
      date: new Date().toISOString(),
      type: type || 'Rent',
      paymentMethod: 'Stripe',
      paymentIntentId: intent.id,
      status: 'Completed',
    });
  });

  return ref.id;
}
