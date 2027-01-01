/**
 * Rent payment maths, shared by the payment dialog and the server that
 * creates card payments, so both always agree on what a student owes.
 *
 * Rent is paid in whole rent periods: a monthly price is paid per month, a
 * yearly price per year. A yearly price is never multiplied by a number of
 * months. The one exception is a yearly listing whose landlord accepts
 * monthly instalments (`monthlyInstalments`): the student may then pay by the
 * month instead, at one instalment (a twelfth of the yearly rent, rounded up
 * to the kobo; see monthlyInstalment in src/lib/rent.ts) per month.
 */
import type { LeaseAgreement, Property } from '@/types';
import { acceptsMonthlyInstalments, monthlyInstalment, monthlyRent, rentPeriodOf } from '@/lib/rent';

type RentTerms = Pick<Property, 'price'> & Partial<Pick<Property, 'rentPeriod' | 'leaseMonths' | 'currency' | 'monthlyInstalments'>>;

/** What one payment is counted in: months or years. */
export type PayBy = 'month' | 'year';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Most months a student can pay ahead in one go when rent is monthly, or paid in monthly instalments. */
export const MAX_MONTHS_AT_ONCE = 12;
/** Most years a student can pay ahead in one go when rent is yearly (never past the lease). */
export const MAX_YEARS_AT_ONCE = 3;

/**
 * Stripe takes at most eight digits in the smallest currency unit
 * (99,999,999 kobo = ₦999,999.99) per payment.
 */
export const CARD_MAX_MINOR_UNITS = 99_999_999;

/**
 * The ways a student can pay this listing's rent: by the year or by the month
 * when a yearly listing accepts monthly instalments, otherwise only by the
 * listing's own period. The listing's own period comes first.
 */
export const payByOptions = (p: Partial<RentTerms>): PayBy[] =>
  acceptsMonthlyInstalments(p) ? ['year', 'month'] : [rentPeriodOf(p)];

/**
 * Checks how the student chose to pay against the listing. Missing means the
 * listing's own period (what older clients send). Null when the listing
 * doesn't allow that choice, e.g. by the month on a yearly listing whose
 * landlord doesn't accept monthly instalments.
 */
export function resolvePayBy(p: Partial<RentTerms>, payBy?: unknown): PayBy | null {
  if (payBy === undefined || payBy === null) return rentPeriodOf(p);
  return (payBy === 'month' || payBy === 'year') && payByOptions(p).includes(payBy) ? payBy : null;
}

const unitOf = (p: Partial<RentTerms>, payBy?: PayBy): PayBy => payBy ?? rentPeriodOf(p);

/** Months in one period paid: 12 when paying by the year, 1 when paying by the month. */
export const monthsPerPeriod = (p: Partial<RentTerms>, payBy?: PayBy) => (unitOf(p, payBy) === 'year' ? 12 : 1);

/** The lease length in whole months, from its dates; falls back to the listing's lease length, then 12. */
export function leaseLengthMonths(
  lease?: Partial<Pick<LeaseAgreement, 'startDate' | 'endDate'>> | null,
  property?: Partial<RentTerms> | null,
): number {
  const start = lease?.startDate ? Date.parse(lease.startDate) : NaN;
  const end = lease?.endDate ? Date.parse(lease.endDate) : NaN;
  if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
    return Math.max(1, Math.round((end - start) / DAY_MS / (365.25 / 12)));
  }
  const months = Number(property?.leaseMonths);
  return Number.isFinite(months) && months > 0 ? Math.round(months) : 12;
}

/**
 * How many periods can be paid at once: up to 12 months for monthly rent; for
 * yearly rent, as many years as the lease runs (1 to 3); for monthly
 * instalments of yearly rent, up to 12 months and never more months than the
 * lease runs. 0 when the listing doesn't allow `payBy`.
 */
export function maxRentPeriods(p: Partial<RentTerms>, leaseMonths = 12, payBy?: PayBy): number {
  const unit = resolvePayBy(p, payBy);
  if (unit === null) return 0;
  if (rentPeriodOf(p) === 'month') return MAX_MONTHS_AT_ONCE;
  if (unit === 'month') return Math.min(MAX_MONTHS_AT_ONCE, Math.max(1, Math.round(leaseMonths)));
  return Math.min(MAX_YEARS_AT_ONCE, Math.max(1, Math.round(leaseMonths / 12)));
}

/** The choices for the "how much are you paying" picker: [1, 2, …, max]. */
export const rentPeriodOptions = (p: Partial<RentTerms>, leaseMonths = 12, payBy?: PayBy) =>
  Array.from({ length: maxRentPeriods(p, leaseMonths, payBy) }, (_, i) => i + 1);

export function isValidRentPeriods(p: Partial<RentTerms>, periods: unknown, leaseMonths = 12, payBy?: PayBy): periods is number {
  return typeof periods === 'number' && Number.isInteger(periods) && periods >= 1 && periods <= maxRentPeriods(p, leaseMonths, payBy);
}

/**
 * What the student pays for `periods` periods: the listed price × periods, or
 * for monthly instalments of yearly rent, one instalment × months. 0 for bad
 * input or a `payBy` the listing doesn't allow.
 */
export function rentPaymentAmount(p: RentTerms, periods: number, payBy?: PayBy): number {
  const price = Number(p.price);
  if (!Number.isFinite(price) || price <= 0 || !Number.isInteger(periods) || periods < 1) return 0;
  const unit = resolvePayBy(p, payBy);
  if (unit === null) return 0;
  if (unit !== rentPeriodOf(p)) {
    // Monthly instalments of yearly rent, counted in kobo so the sum is exact.
    const instalment = monthlyInstalment(p);
    return instalment === null ? 0 : (Math.round(instalment * 100) * periods) / 100;
  }
  return Math.round(price * periods * 100) / 100;
}

/** How many months `periods` periods cover: what payment records store as `months`. */
export const monthsCovered = (p: Partial<RentTerms>, periods: number, payBy?: PayBy) => periods * monthsPerPeriod(p, payBy);

/** "1 month", "3 months", "1 year", "2 years". */
export function periodCountText(p: Partial<RentTerms>, periods: number, payBy?: PayBy): string {
  const unit = unitOf(p, payBy);
  return `${periods} ${unit}${periods === 1 ? '' : 's'}`;
}

/**
 * How much more twelve monthly instalments cost than paying the year in one
 * go, because each instalment is rounded up to the kobo: 0 when the yearly
 * rent splits evenly, at most 0.11 otherwise. 0 without instalments.
 */
export function instalmentRoundingExtra(p: RentTerms): number {
  const instalment = monthlyInstalment(p);
  if (instalment === null) return 0;
  return (Math.round(instalment * 100) * 12 - Math.round(Number(p.price) * 100)) / 100;
}

/** Months as words: 12 → "1 year", 24 → "2 years", 18 → "18 months", 1 → "1 month". */
export function monthsText(months: number): string {
  if (months >= 12 && months % 12 === 0) return months === 12 ? '1 year' : `${months / 12} years`;
  return `${months} month${months === 1 ? '' : 's'}`;
}

/** Whether an amount is too large for a single card payment. */
export const exceedsCardLimit = (amount: number) => Math.round(amount * 100) > CARD_MAX_MINOR_UNITS;

/**
 * The refund owed for rent paid ahead, when a landlord ends a tenancy early:
 * whole 30-day months at the monthly rent, plus the remaining days at a
 * thirtieth of it. Yearly rent is converted to its monthly amount first, so a
 * year paid ahead is refunded as about one year of rent, not twelve years.
 * The same rate applies whether the student paid by the year or in monthly
 * instalments (an instalment is the same twelfth, rounded up to the kobo,
 * which the rounding to whole currency units here absorbs).
 * Rounded to whole currency units.
 */
export function proratedRefund(p: Pick<RentTerms, 'price'> & Partial<RentTerms>, daysRemaining: number): number {
  if (!Number.isFinite(daysRemaining) || daysRemaining <= 0) return 0;
  const days = Math.floor(daysRemaining);
  const monthly = monthlyRent(p);
  const fullMonths = Math.floor(days / 30);
  const remainingDays = days % 30;
  return Math.round(fullMonths * monthly + remainingDays * (monthly / 30));
}

export type RentCharge = {
  amount: number;
  currency: string;
  periods: number;
  /** Whether `periods` counts months or years. */
  payBy: PayBy;
  months: number;
  type: 'Lease Activation' | 'Rent';
};

export type RentChargeResult = ({ ok: true } & RentCharge) | { ok: false; status: number; message: string };

/**
 * Works out a card rent payment from the stored lease and listing, for the
 * signed-in tenant. The browser only chooses how many periods to pay and,
 * where the landlord accepts monthly instalments, whether they are months or
 * years; the price, currency and payee all come from the database.
 */
export function rentChargeFor(input: {
  uid: string;
  lease: Pick<LeaseAgreement, 'tenantId' | 'landlordId' | 'propertyId' | 'status' | 'tenantSigned'> &
    Partial<Pick<LeaseAgreement, 'startDate' | 'endDate' | 'currency'>>;
  property: RentTerms & Partial<Pick<Property, 'landlordId'>>;
  periods: unknown;
  /** 'month' or 'year'; missing means the listing's own rent period. */
  payBy?: unknown;
}): RentChargeResult {
  const { uid, lease, property, periods } = input;
  if (lease.tenantId !== uid) return { ok: false, status: 403, message: 'This lease belongs to another account.' };
  if (property.landlordId !== lease.landlordId) return { ok: false, status: 400, message: 'Property and landlord do not match.' };

  const activation = lease.status === 'pending';
  if (activation && !lease.tenantSigned) return { ok: false, status: 409, message: 'Sign the lease before paying.' };
  if (!activation && lease.status !== 'active') return { ok: false, status: 409, message: 'This lease is not open for payments.' };

  const payBy = resolvePayBy(property, input.payBy);
  if (payBy === null) {
    return { ok: false, status: 400, message: "This home's rent can't be paid that way. Choose how much rent to pay again." };
  }
  const leaseMonths = leaseLengthMonths(lease, property);
  if (!isValidRentPeriods(property, periods, leaseMonths, payBy)) {
    return { ok: false, status: 400, message: 'Choose how much rent to pay.' };
  }
  const amount = rentPaymentAmount(property, periods, payBy);
  if (amount <= 0) return { ok: false, status: 400, message: 'This listing has no rent set.' };

  const currency = (property.currency || lease.currency || 'NGN').toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, status: 400, message: 'Invalid currency.' };

  return {
    ok: true,
    amount,
    currency,
    periods,
    payBy,
    months: monthsCovered(property, periods, payBy),
    type: activation ? 'Lease Activation' : 'Rent',
  };
}
