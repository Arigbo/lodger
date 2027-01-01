import type { Property } from '@/types';
import { formatPrice } from '@/lib/utils';

type RentTerms = Pick<Property, 'price' | 'currency'> & Partial<Pick<Property, 'rentPeriod' | 'cautionFee' | 'leaseMonths'>>;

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

/** "Monthly rent" or "Yearly rent", for labels beside the amount. */
export const rentLabel = (p: Partial<RentTerms>) => (rentPeriodOf(p) === 'year' ? 'Yearly rent' : 'Monthly rent');

/** What a student pays before moving in: the first rent payment plus any caution fee. */
export const moveInCost = (p: RentTerms) => p.price + (p.cautionFee && p.cautionFee > 0 ? p.cautionFee : 0);
