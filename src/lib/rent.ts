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

/** What a student pays before moving in: the first rent payment plus any caution fee. */
export const moveInCost = (p: RentTerms) => p.price + (p.cautionFee && p.cautionFee > 0 ? p.cautionFee : 0);
