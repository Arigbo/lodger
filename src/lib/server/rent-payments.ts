import 'server-only';
import { getAdminDb } from '@/firebase/admin';
import { buildNotification } from '@/lib/notifications';
import { formatPrice } from '@/lib/utils';
import { siteConfig } from '@/config/site';
import { landlordPayout } from '@/lib/money';
import type { PaymentMetadata, VerifiedTransaction } from '@/lib/server/paystack';

function readMetadata(raw: VerifiedTransaction['metadata']): PaymentMetadata | null {
  let meta = raw;
  if (typeof meta === 'string') {
    try {
      meta = JSON.parse(meta) as Partial<PaymentMetadata>;
    } catch {
      return null;
    }
  }
  if (!meta || !meta.leaseId || !meta.tenantId || !meta.landlordId || !meta.propertyId) return null;
  return {
    leaseId: String(meta.leaseId),
    tenantId: String(meta.tenantId),
    landlordId: String(meta.landlordId),
    propertyId: String(meta.propertyId),
    months: Number(meta.months) || 1,
    periods: Number(meta.periods) || 1,
    type: meta.type === 'Lease Activation' ? 'Lease Activation' : 'Rent',
  };
}

/**
 * Lodger's fee and the landlord's share of a payment, in kobo, as Paystack
 * actually split it. Falls back to the current fee setting for payments
 * without split details.
 */
export function splitOf(tx: Pick<VerifiedTransaction, 'amount' | 'fees_split'>) {
  const split = tx.fees_split;
  const landlord = Number(split?.subaccount);
  const charge = Number(split?.params?.transaction_charge);
  if (split && Number.isFinite(landlord) && Number.isFinite(charge)) {
    return { platformFeeMinor: charge, landlordShareMinor: landlord };
  }
  const { fee, receives } = landlordPayout(tx.amount, siteConfig.platformCommissionRate);
  return { platformFeeMinor: fee, landlordShareMinor: receives };
}

export type RecordResult =
  | { recorded: true; alreadyRecorded: boolean; metadata: PaymentMetadata; amount: number; currency: string }
  | { recorded: false; reason: string };

/**
 * Records a successful Paystack payment exactly once (the callback page and the
 * webhook can both report the same payment) and, for a first payment, activates
 * the lease and marks the property occupied.
 */
export async function recordPaystackPayment(tx: VerifiedTransaction): Promise<RecordResult> {
  if (tx.status !== 'success') return { recorded: false, reason: `Payment status is ${tx.status}` };
  if (tx.currency !== 'NGN') return { recorded: false, reason: 'Unexpected currency' };
  const metadata = readMetadata(tx.metadata);
  if (!metadata) return { recorded: false, reason: 'Payment is missing its lease details' };

  const db = getAdminDb();
  const txRef = db.collection('transactions').doc(`paystack_${tx.reference}`);
  const leaseRef = db.collection('leaseAgreements').doc(metadata.leaseId);
  const propertyRef = db.collection('properties').doc(metadata.propertyId);
  const amount = tx.amount / 100;
  const { platformFeeMinor, landlordShareMinor } = splitOf(tx);
  const now = new Date().toISOString();

  const outcome = await db.runTransaction(async (t) => {
    const [existing, lease, property] = await Promise.all([t.get(txRef), t.get(leaseRef), t.get(propertyRef)]);
    if (existing.exists) return { alreadyRecorded: true, activated: false, title: property.data()?.title as string | undefined };

    t.set(txRef, {
      landlordId: metadata.landlordId,
      tenantId: metadata.tenantId,
      propertyId: metadata.propertyId,
      leaseId: metadata.leaseId,
      amount,
      currency: 'NGN',
      months: metadata.months,
      date: tx.paid_at || now,
      type: metadata.type,
      paymentMethod: 'Paystack',
      paymentReference: tx.reference,
      channel: tx.channel ?? null,
      platformFee: platformFeeMinor / 100,
      landlordShare: landlordShareMinor / 100,
      processorFee: typeof tx.fees === 'number' ? tx.fees / 100 : null,
      status: 'Completed',
    });

    let activated = false;
    if (metadata.type === 'Lease Activation' && lease.exists && lease.data()?.status === 'pending') {
      t.update(leaseRef, { status: 'active', paymentMethod: 'paystack', paymentConfirmed: true });
      t.update(propertyRef, { status: 'occupied', currentTenantId: metadata.tenantId, leaseStartDate: now });
      activated = true;
    }
    return { alreadyRecorded: false, activated, title: property.data()?.title as string | undefined };
  });

  if (!outcome.alreadyRecorded) {
    const tenant = await db.collection('users').doc(metadata.tenantId).get();
    const tenantName = (tenant.data()?.name as string | undefined) || 'Your tenant';
    const paid = formatPrice(amount, 'NGN');
    await db
      .collection('notifications')
      .add(
        buildNotification({
          toUserId: metadata.landlordId,
          type: outcome.activated ? 'LEASE_SIGNED' : 'PAYMENT_RECEIVED',
          tenantName,
          propertyTitle: outcome.title,
          link: outcome.activated ? `/landlord/leases/${metadata.leaseId}` : '/landlord/transactions',
          customMessage: outcome.activated
            ? `${tenantName} signed the lease for ${outcome.title ?? 'your property'} and paid ${paid}. The lease is now active.`
            : `${tenantName} paid ${paid} rent for ${outcome.title ?? 'your property'}.`,
        }),
      )
      .catch((error) => console.error('Failed to notify landlord of payment:', error));
  }

  return { recorded: true, alreadyRecorded: outcome.alreadyRecorded, metadata, amount, currency: 'NGN' };
}
