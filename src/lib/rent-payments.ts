/**
 * Rent payment maths, shared by the payment dialog and the server that
 * creates card payments, so both always agree on what a student owes.
 *
 * Rent is paid in whole rent periods: a monthly price is paid per month, a
 * yearly price per year. A yearly price is never multiplied by a number of
 * months.
 */
import type { LeaseAgreement, Property } from '@/types';
import { monthlyRent, rentPeriodOf } from '@/lib/rent';

type RentTerms = Pick<Property, 'price'> & Partial<Pick<Property, 'rentPeriod' | 'leaseMonths' | 'currency'>>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Most months a student can pay ahead in one go when rent is monthly. */
export const MAX_MONTHS_AT_ONCE = 12;
/** Most years a student can pay ahead in one go when rent is yearly (never past the lease). */
export const MAX_YEARS_AT_ONCE = 3;
/**
 * Yearly rent can also be paid half a year at a time: `periods` is then 0.5
 * (six months at half the yearly price). Monthly rent is always whole months.
 */
export const HALF_YEAR = 0.5;

/** Whether `periods` is the half-year choice on a yearly listing. */
const isHalfYear = (p: Partial<RentTerms>, periods: unknown) => periods === HALF_YEAR && rentPeriodOf(p) === 'year';

/**
 * Stripe takes at most eight digits in the smallest currency unit
 * (99,999,999 kobo = ₦999,999.99) per payment.
 */
export const CARD_MAX_MINOR_UNITS = 99_999_999;

/** 12 for yearly rent, 1 for monthly. */
export const monthsPerPeriod = (p: Partial<RentTerms>) => (rentPeriodOf(p) === 'year' ? 12 : 1);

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
 * How many rent periods can be paid at once: up to 12 months for monthly
 * rent; for yearly rent, as many years as the lease runs (1 to 3).
 */
export function maxRentPeriods(p: Partial<RentTerms>, leaseMonths = 12): number {
  if (rentPeriodOf(p) === 'month') return MAX_MONTHS_AT_ONCE;
  return Math.min(MAX_YEARS_AT_ONCE, Math.max(1, Math.round(leaseMonths / 12)));
}

/** The choices for the "how much are you paying" picker: [1, 2, …, max], with half a year first for yearly rent. */
export const rentPeriodOptions = (p: Partial<RentTerms>, leaseMonths = 12) => [
  ...(rentPeriodOf(p) === 'year' ? [HALF_YEAR] : []),
  ...Array.from({ length: maxRentPeriods(p, leaseMonths) }, (_, i) => i + 1),
];

export function isValidRentPeriods(p: Partial<RentTerms>, periods: unknown, leaseMonths = 12): periods is number {
  if (isHalfYear(p, periods)) return true;
  return typeof periods === 'number' && Number.isInteger(periods) && periods >= 1 && periods <= maxRentPeriods(p, leaseMonths);
}

/** What the student pays for `periods` rent periods: the listed price × periods (half for half a year). 0 for bad input. */
export function rentPaymentAmount(p: RentTerms, periods: number): number {
  const price = Number(p.price);
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (!isHalfYear(p, periods) && (!Number.isInteger(periods) || periods < 1)) return 0;
  return Math.round(price * periods * 100) / 100;
}

/** How many months `periods` rent periods cover: what payment records store as `months`. */
export const monthsCovered = (p: Partial<RentTerms>, periods: number) => periods * monthsPerPeriod(p);

/** "1 month", "3 months", "1 year", "2 years". */
export function periodCountText(p: Partial<RentTerms>, periods: number): string {
  if (isHalfYear(p, periods)) return 'half a year';
  const unit = rentPeriodOf(p);
  return `${periods} ${unit}${periods === 1 ? '' : 's'}`;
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
  months: number;
  type: 'Lease Activation' | 'Rent';
};

export type RentChargeResult = ({ ok: true } & RentCharge) | { ok: false; status: number; message: string };

/**
 * Works out a card rent payment from the stored lease and listing, for the
 * signed-in tenant. The browser only chooses how many periods to pay; the
 * price, currency and payee all come from the database.
 */
export function rentChargeFor(input: {
  uid: string;
  lease: Pick<LeaseAgreement, 'tenantId' | 'landlordId' | 'propertyId' | 'status' | 'tenantSigned'> &
    Partial<Pick<LeaseAgreement, 'startDate' | 'endDate' | 'currency'>>;
  property: RentTerms & Partial<Pick<Property, 'landlordId'>>;
  periods: unknown;
}): RentChargeResult {
  const { uid, lease, property, periods } = input;
  if (lease.tenantId !== uid) return { ok: false, status: 403, message: 'This lease belongs to another account.' };
  if (property.landlordId !== lease.landlordId) return { ok: false, status: 400, message: 'Property and landlord do not match.' };

  const activation = lease.status === 'pending';
  if (activation && !lease.tenantSigned) return { ok: false, status: 409, message: 'Sign the lease before paying.' };
  if (!activation && lease.status !== 'active') return { ok: false, status: 409, message: 'This lease is not open for payments.' };

  const leaseMonths = leaseLengthMonths(lease, property);
  if (!isValidRentPeriods(property, periods, leaseMonths)) {
    return { ok: false, status: 400, message: 'Choose how much rent to pay.' };
  }
  const amount = rentPaymentAmount(property, periods);
  if (amount <= 0) return { ok: false, status: 400, message: 'This listing has no rent set.' };

  const currency = (property.currency || lease.currency || 'NGN').toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, status: 400, message: 'Invalid currency.' };

  return {
    ok: true,
    amount,
    currency,
    periods,
    months: monthsCovered(property, periods),
    type: activation ? 'Lease Activation' : 'Rent',
  };
}
