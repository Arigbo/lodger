import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { ApiError, readJson, requireUser, withApiHandler } from '@/lib/server/api';
import { getStripe } from '@/lib/server/stripe';
import { getAdminDb } from '@/firebase/admin';
import { getPrivateDetailsFor } from '@/lib/server/users';
import { siteConfig } from '@/config/site';
import { landlordPayout } from '@/lib/money';
import { CARD_MAX_MINOR_UNITS, rentChargeFor } from '@/lib/rent-payments';
import { formatPrice } from '@/lib/utils';
import type { LeaseAgreement, Property } from '@/types';

export const dynamic = 'force-dynamic';

type Body = {
  leaseId?: unknown;
  /** How many periods (months or years, see payBy) to pay. */
  periods?: unknown;
  /**
   * 'month' or 'year'. Missing means the listing's own rent period; 'month' on
   * a yearly listing is allowed only when its landlord accepts monthly
   * instalments.
   */
  payBy?: unknown;
  tenantName?: unknown;
};

/**
 * Creates a PaymentIntent for rent on a lease. The tenant is always the
 * signed-in user, and the amount, currency and landlord come from the stored
 * lease and listing: the browser only says which lease, how many periods and
 * (where the landlord accepts monthly instalments) whether they are months or
 * years. Funds go to the landlord's connected Stripe account, less
 * Lodger's fee (siteConfig.platformCommissionRate, 0 during launch).
 */
export const POST = withApiHandler(async (request: Request) => {
  const { uid } = await requireUser(request);
  const { leaseId, periods, payBy, tenantName } = await readJson<Body>(request);
  if (typeof leaseId !== 'string' || !leaseId || leaseId.includes('/')) throw new ApiError(400, 'Lease ID is required.');

  const db = getAdminDb();
  const leaseSnap = await db.collection('leaseAgreements').doc(leaseId).get();
  const lease = leaseSnap.data() as LeaseAgreement | undefined;
  if (!lease) throw new ApiError(404, 'Lease not found.');
  const propertySnap = await db.collection('properties').doc(lease.propertyId).get();
  const property = propertySnap.data() as Property | undefined;
  if (!property) throw new ApiError(404, 'Property not found.');

  const charge = rentChargeFor({ uid, lease, property, periods, payBy });
  if (!charge.ok) throw new ApiError(charge.status, charge.message);

  const amountMinor = Math.round(charge.amount * 100);
  if (amountMinor > CARD_MAX_MINOR_UNITS) {
    throw new ApiError(
      400,
      `Card payments are limited to ${formatPrice(CARD_MAX_MINOR_UNITS / 100, charge.currency)} at a time. Pay by bank transfer instead.`,
    );
  }

  const destination = (await getPrivateDetailsFor(lease.landlordId))?.stripeAccountId;
  // Without a connected account the money would stay with Lodger, not the landlord.
  if (!destination) throw new ApiError(400, "The property owner hasn't set up card payments yet. Pay by bank transfer instead.");

  const { fee } = landlordPayout(amountMinor, siteConfig.platformCommissionRate);

  // Stripe metadata values must be strings. Set here, never from the browser:
  // the payment record is written from it.
  const metadata: Record<string, string> = {
    landlordId: lease.landlordId,
    tenantId: uid,
    propertyId: lease.propertyId,
    leaseId,
    type: charge.type,
    months: String(charge.months),
    periods: String(charge.periods),
    payBy: charge.payBy,
    rentPeriod: property.rentPeriod === 'year' ? 'year' : 'month',
    currency: charge.currency,
    ...(typeof tenantName === 'string' && tenantName ? { tenantName: tenantName.slice(0, 200) } : {}),
  };

  const params: Stripe.PaymentIntentCreateParams = {
    amount: amountMinor,
    currency: charge.currency.toLowerCase(),
    automatic_payment_methods: { enabled: true },
    metadata,
    transfer_data: { destination },
    ...(fee > 0 ? { application_fee_amount: fee } : {}),
  };

  try {
    const intent = await getStripe().paymentIntents.create(params);
    return NextResponse.json({ clientSecret: intent.client_secret, amount: charge.amount, currency: charge.currency });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'insufficient_capabilities_for_transfer') {
      throw new ApiError(400, 'The property owner needs to finish their Stripe setup before accepting card payments.');
    }
    throw error;
  }
});
