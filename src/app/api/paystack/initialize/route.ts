import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { ApiError, readJson, requireUser, withApiHandler } from '@/lib/server/api';
import { checkRateLimit, paymentRateLimit } from '@/lib/server/rate-limit';
import { initializeTransaction } from '@/lib/server/paystack';
import { getPrivateDetails } from '@/lib/server/users';
import { getAdminDb } from '@/firebase/admin';
import { siteConfig } from '@/config/site';
import { landlordPayout } from '@/lib/money';
import { rentChargeFor } from '@/lib/rent-payments';
import type { LeaseAgreement, Property } from '@/types';

export const dynamic = 'force-dynamic';

type Body = {
  leaseId?: unknown;
  /** How many rent periods to pay: months for monthly rent, years (or 0.5) for yearly rent. */
  periods?: unknown;
};

/** Paystack's smallest NGN charge is ₦100. */
const MIN_AMOUNT_MINOR = 10_000;

/**
 * Starts a Paystack checkout for rent. The amount comes from the stored lease
 * and listing (the same rentChargeFor as card payments), never from the
 * browser, and the tenant must be the signed-in user. Returns the Paystack
 * page to send the tenant to.
 */
export const POST = withApiHandler(async (request: Request) => {
  const token = await requireUser(request);
  const limit = await checkRateLimit(paymentRateLimit, `paystack:${token.uid}`);
  if (!limit.success) throw new ApiError(429, 'Too many payment attempts. Please wait a minute and try again.');

  const { leaseId, periods } = await readJson<Body>(request);
  if (typeof leaseId !== 'string' || !leaseId || leaseId.includes('/')) throw new ApiError(400, 'Lease ID is required.');

  const db = getAdminDb();
  const lease = (await db.collection('leaseAgreements').doc(leaseId).get()).data() as LeaseAgreement | undefined;
  if (!lease || lease.tenantId !== token.uid) throw new ApiError(404, 'Lease not found.');
  const property = (await db.collection('properties').doc(lease.propertyId).get()).data() as Property | undefined;
  if (!property) throw new ApiError(404, 'Property not found.');

  const charge = rentChargeFor({ uid: token.uid, lease, property, periods });
  if (!charge.ok) throw new ApiError(charge.status, charge.message);
  if (charge.currency !== 'NGN') throw new ApiError(400, 'Online payments through Lodger are in naira only.');

  const details = await getPrivateDetails([lease.landlordId, token.uid]);
  const subaccount = details.get(lease.landlordId)?.paystackSubaccountCode;
  if (!subaccount) throw new ApiError(400, 'This landlord has not set up online payments yet. Please pay them directly.');

  const amountMinor = Math.round(charge.amount * 100);
  if (!Number.isSafeInteger(amountMinor) || amountMinor < MIN_AMOUNT_MINOR) throw new ApiError(400, 'Invalid payment amount.');
  const { fee } = landlordPayout(amountMinor, siteConfig.platformCommissionRate);

  const email = token.email || details.get(token.uid)?.email;
  if (!email) throw new ApiError(400, 'Add an email address to your account before paying online.');

  const origin = process.env.NEXT_PUBLIC_SITE_URL ? siteConfig.url : new URL(request.url).origin;
  const reference = `lodger_${Date.now()}_${randomBytes(6).toString('hex')}`;

  const checkout = await initializeTransaction({
    email,
    amountMinor,
    reference,
    callbackUrl: `${origin}/payments/paystack/callback`,
    subaccount,
    platformFeeMinor: fee,
    metadata: {
      leaseId,
      tenantId: token.uid,
      landlordId: lease.landlordId,
      propertyId: lease.propertyId,
      months: charge.months,
      periods: charge.periods,
      type: charge.type,
    },
  });

  return NextResponse.json({ authorizationUrl: checkout.authorization_url, reference: checkout.reference });
});
