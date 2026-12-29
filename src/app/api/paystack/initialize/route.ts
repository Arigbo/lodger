import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { ApiError, readJson, requireUser, withApiHandler } from '@/lib/server/api';
import { checkRateLimit, paymentRateLimit } from '@/lib/server/rate-limit';
import { initializeTransaction } from '@/lib/server/paystack';
import { getAdminDb } from '@/firebase/admin';
import { siteConfig } from '@/config/site';
import { isAllowedMonths, rentForMonths, rentPeriodOf, splitPayment } from '@/lib/rent';
import type { Property } from '@/types';

export const dynamic = 'force-dynamic';

type Body = { leaseId?: string; months?: number };

/**
 * Starts a Paystack checkout for rent. The amount is worked out here from the
 * listing, never taken from the browser, and the tenant must be the signed-in
 * user. Returns the Paystack page to send the tenant to.
 */
export const POST = withApiHandler(async (request: Request) => {
  const token = await requireUser(request);
  const limit = await checkRateLimit(paymentRateLimit, `paystack:${token.uid}`);
  if (!limit.success) throw new ApiError(429, 'Too many payment attempts. Please wait a minute and try again.');

  const { leaseId, months } = await readJson<Body>(request);
  if (!leaseId) throw new ApiError(400, 'Lease ID is required.');

  const db = getAdminDb();
  const leaseSnap = await db.collection('leaseAgreements').doc(leaseId).get();
  const lease = leaseSnap.data();
  if (!lease || lease.tenantId !== token.uid) throw new ApiError(404, 'Lease not found.');

  const isActivation = lease.status === 'pending';
  if (isActivation && !lease.tenantSigned) throw new ApiError(400, 'Sign the lease before paying.');
  if (!isActivation && lease.status !== 'active') throw new ApiError(400, 'This lease is not open for payments.');

  const [propertySnap, landlordSnap, tenantSnap] = await Promise.all([
    db.collection('properties').doc(lease.propertyId).get(),
    db.collection('users').doc(lease.landlordId).get(),
    db.collection('users').doc(token.uid).get(),
  ]);
  const property = propertySnap.data() as Property | undefined;
  if (!property) throw new ApiError(404, 'Property not found.');
  if ((property.currency || '').toUpperCase() !== 'NGN') {
    throw new ApiError(400, 'Online payments through Lodger are in naira only.');
  }

  const subaccount = landlordSnap.data()?.paystackSubaccountCode as string | undefined;
  if (!subaccount) throw new ApiError(400, 'This landlord has not set up online payments yet. Please pay them directly.');

  const period = rentPeriodOf(property);
  const count = Number(months);
  if (!isAllowedMonths(period, count)) throw new ApiError(400, 'Choose how much rent to pay.');

  const amountMinor = Math.round(rentForMonths(property.price, period, count) * 100);
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 10_000) throw new ApiError(400, 'Invalid payment amount.');
  const { platformFeeMinor } = splitPayment(amountMinor, siteConfig.platformCommissionRate);

  const email = token.email || (tenantSnap.data()?.email as string | undefined);
  if (!email) throw new ApiError(400, 'Add an email address to your account before paying online.');

  const origin = process.env.NEXT_PUBLIC_SITE_URL ? siteConfig.url : new URL(request.url).origin;
  const reference = `lodger_${Date.now()}_${randomBytes(6).toString('hex')}`;

  const checkout = await initializeTransaction({
    email,
    amountMinor,
    reference,
    callbackUrl: `${origin}/payments/paystack/callback`,
    subaccount,
    platformFeeMinor,
    metadata: {
      leaseId,
      tenantId: token.uid,
      landlordId: lease.landlordId,
      propertyId: lease.propertyId,
      months: count,
      type: isActivation ? 'Lease Activation' : 'Rent',
    },
  });

  return NextResponse.json({ authorizationUrl: checkout.authorization_url, reference: checkout.reference });
});
