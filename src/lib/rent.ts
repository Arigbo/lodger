import type { Property } from '@/types';
import { formatPrice } from '@/lib/utils';

type RentTerms = Pick<Property, 'price' | 'currency'> &
  Partial<Pick<Property, 'rentPeriod' | 'cautionFee' | 'leaseMonths' | 'monthlyInstalments'>>;

export const rentPeriodOf = (p: Partial<RentTerms>): 'month' | 'year' => (p.rentPeriod === 'year' ? 'year' : 'month');

/** "/month" or "/year", for beside a price. */
export const perPeriod = (p: Partial<RentTerms>) => `/${rentPeriodOf(p)}`;

/** "₦540,000 a year" */
export const rentText = (p: RentTerms) => `${formatPrice(p.price, p.currency)} a ${rentPeriodOf(p)}`;

export const leaseLengthText = (p: Partial<RentTerms>) => {
  const months = p.leaseMonths && p.leaseMonths > 0 ? p.leaseMonths : 12;
  if (months % 12 === 0) return months === 12 ? '1 year' : `${months / 12} years`;
  return `${months} month${months === 1 ? '' : 's'}`;
};

/**
 * The rent as a monthly amount, in the listing's own currency: yearly rent ÷ 12.
 * Used to filter, sort and compare homes priced by the month and by the year
 * on the same basis (a ₦650,000/year home is about ₦54,167 a month).
 */
export const monthlyRent = (p: Pick<RentTerms, 'price'> & Partial<RentTerms>): number => {
  const price = Number(p.price) || 0;
  return rentPeriodOf(p) === 'year' ? price / 12 : price;
};

/** "about ₦54,167 a month" for yearly rent; null when the rent is already monthly. */
export const monthlyEquivalentText = (p: RentTerms): string | null =>
  rentPeriodOf(p) === 'year' ? `about ${formatPrice(Math.round(monthlyRent(p)), p.currency)} a month` : null;

/**
 * True when a yearly listing lets students pay in monthly instalments. The
 * landlord chooses this per listing (`monthlyInstalments`); a missing flag
 * means no, and it means nothing on a monthly listing.
 */
export const acceptsMonthlyInstalments = (p: Partial<Pick<RentTerms, 'rentPeriod' | 'monthlyInstalments'>> | null | undefined): boolean =>
  !!p && rentPeriodOf(p) === 'year' && p.monthlyInstalments === true;

/**
 * One monthly instalment of yearly rent: a twelfth of the yearly rent,
 * rounded UP to the smallest currency unit (the kobo for naira). Rounding up
 * keeps every instalment the same size and never leaves the landlord short;
 * when the rent doesn't split evenly, twelve instalments come to at most 11
 * kobo more than the yearly rent (₦650,000 a year is ₦54,166.67 a month,
 * ₦650,000.04 over twelve months), and the payment screen says so. Null when
 * the listing doesn't accept monthly instalments.
 */
export function monthlyInstalment(p: Partial<RentTerms> | null | undefined): number | null {
  if (!acceptsMonthlyInstalments(p)) return null;
  const priceMinor = Math.round((Number(p?.price) || 0) * 100);
  if (priceMinor <= 0) return null;
  return Math.ceil(priceMinor / 12) / 100;
}

/** "monthly instalments of ₦80,000 accepted", or null when the listing doesn't accept them. */
export function monthlyInstalmentsText(p: RentTerms): string | null {
  const instalment = monthlyInstalment(p);
  return instalment === null ? null : `monthly instalments of ${formatPrice(instalment, p.currency)} accepted`;
}

/** "₦960,000 a year · monthly instalments of ₦80,000 accepted", or just rentText when there are none. */
export function rentTermsText(p: RentTerms): string {
  const instalments = monthlyInstalmentsText(p);
  return instalments ? `${rentText(p)} · ${instalments}` : rentText(p);
}

/** "Monthly rent" or "Yearly rent", for labels beside the amount. */
export const rentLabel = (p: Partial<RentTerms>) => (rentPeriodOf(p) === 'year' ? 'Yearly rent' : 'Monthly rent');

/** What a student pays before moving in: the first rent payment plus any caution fee. */
export const moveInCost = (p: RentTerms) => p.price + (p.cautionFee && p.cautionFee > 0 ? p.cautionFee : 0);

/**
 * The least a student can pay before moving in when the landlord accepts
 * monthly instalments: the first instalment plus any caution fee. Null when
 * the listing doesn't accept them.
 */
export function moveInCostByInstalment(p: RentTerms): number | null {
  const instalment = monthlyInstalment(p);
  if (instalment === null) return null;
  return Math.round((instalment + (p.cautionFee && p.cautionFee > 0 ? p.cautionFee : 0)) * 100) / 100;
}
