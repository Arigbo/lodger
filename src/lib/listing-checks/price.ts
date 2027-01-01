import { AREA_NGN_RANGES, NATIONAL_NGN_RANGES, SCHOOL_NGN_RANGES, type RentRange } from '@/config/listing-price-ranges';
import type { CheckResult } from '@/lib/listing-moderation';

type PriceInput = {
  price: number;
  currency?: string;
  rentPeriod?: 'month' | 'year';
  location?: { city?: string; state?: string; school?: string | null };
};

const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;

/** The range that applies to a listing, and where it came from. */
export function rentRangeFor(input: PriceInput): { range: RentRange; place: string } {
  const period = input.rentPeriod === 'year' ? 'year' : 'month';
  const school = input.location?.school?.trim();
  if (school && SCHOOL_NGN_RANGES[school]) return { range: SCHOOL_NGN_RANGES[school][period], place: school };
  for (const name of [input.location?.city, input.location?.state]) {
    const key = name?.trim().toLowerCase();
    if (key && AREA_NGN_RANGES[key]) return { range: AREA_NGN_RANGES[key][period], place: name!.trim() };
  }
  return { range: NATIONAL_NGN_RANGES[period], place: 'Nigeria' };
}

/** Rent outside the usual range for its period, city and school → a person checks it. */
export function checkPrice(input: PriceInput): CheckResult {
  const label = 'Rent in the usual range';
  if ((input.currency || 'NGN').toUpperCase() !== 'NGN') {
    return { id: 'price', label, outcome: 'not_run', reason: 'The price check only covers rent in naira.' };
  }
  const price = Number(input.price);
  const period = input.rentPeriod === 'year' ? 'year' : 'month';
  const { range, place } = rentRangeFor(input);
  if (!Number.isFinite(price) || price <= 0) {
    return { id: 'price', label, outcome: 'fail', reason: 'Enter the rent.' };
  }
  if (price < range.min || price > range.max) {
    return {
      id: 'price',
      label,
      outcome: 'review',
      reason: `${naira(price)} a ${period} is ${price < range.min ? 'lower' : 'higher'} than we usually see near ${place} (${naira(range.min)} to ${naira(range.max)} a ${period}). If it's right, a reviewer will confirm it; if not, check the amount and whether it's per month or per year.`,
      detail: { price, period, range, place },
    };
  }
  return { id: 'price', label, outcome: 'pass', reason: '', detail: { range, place } };
}
