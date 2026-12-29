import { describe, expect, it } from 'vitest';
import { isAllowedMonths, paymentOptions, rentForMonths, rentPeriodOf, rentSuffix, splitPayment } from './rent';

describe('rent', () => {
  it('treats listings without a period as monthly', () => {
    expect(rentPeriodOf({})).toBe('month');
    expect(rentSuffix({})).toBe('/mo');
    expect(rentSuffix({ rentPeriod: 'year' })).toBe('/yr');
  });

  it('offers a full or half year for yearly rent', () => {
    expect(paymentOptions('year').map((o) => o.months)).toEqual([12, 6]);
    expect(paymentOptions('month')).toHaveLength(12);
    expect(isAllowedMonths('year', 3)).toBe(false);
    expect(isAllowedMonths('month', 3)).toBe(true);
  });

  it('prices months of rent for both periods', () => {
    expect(rentForMonths(400_000, 'year', 12)).toBe(400_000);
    expect(rentForMonths(400_000, 'year', 6)).toBe(200_000);
    expect(rentForMonths(35_000, 'month', 3)).toBe(105_000);
    expect(rentForMonths(100_000, 'year', 6)).toBe(50_000);
  });

  it('splits a payment into the fee and the landlord share', () => {
    expect(splitPayment(40_000_000, 0.2)).toEqual({ platformFeeMinor: 8_000_000, landlordShareMinor: 32_000_000 });
    const odd = splitPayment(333, 0.2);
    expect(odd.platformFeeMinor + odd.landlordShareMinor).toBe(333);
  });
});
