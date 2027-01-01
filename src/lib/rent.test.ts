import { describe, expect, it } from 'vitest';
import {
  acceptsMonthlyInstalments,
  leaseLengthText,
  monthlyEquivalentText,
  monthlyInstalment,
  monthlyInstalmentsText,
  monthlyRent,
  moveInCost,
  moveInCostByInstalment,
  perPeriod,
  rentLabel,
  rentTermsText,
  rentText,
} from './rent';

describe('rent terms', () => {
  it('treats listings without a period as monthly', () => {
    expect(perPeriod({})).toBe('/month');
    expect(rentText({ price: 45000, currency: 'NGN' })).toBe('₦45,000 a month');
  });
  it('shows yearly rent', () => {
    expect(rentText({ price: 540000, currency: 'NGN', rentPeriod: 'year' })).toBe('₦540,000 a year');
  });
  it('adds the caution fee to the move-in cost', () => {
    expect(moveInCost({ price: 540000, currency: 'NGN', cautionFee: 50000 })).toBe(590000);
    expect(moveInCost({ price: 540000, currency: 'NGN' })).toBe(540000);
  });
  it('describes the lease length', () => {
    expect(leaseLengthText({})).toBe('1 year');
    expect(leaseLengthText({ leaseMonths: 6 })).toBe('6 months');
    expect(leaseLengthText({ leaseMonths: 24 })).toBe('2 years');
  });
  it('compares yearly and monthly rent per month', () => {
    expect(monthlyRent({ price: 650000, rentPeriod: 'year' })).toBeCloseTo(54166.67, 1);
    expect(monthlyRent({ price: 50000, rentPeriod: 'month' })).toBe(50000);
    expect(monthlyRent({ price: 45000 })).toBe(45000);
    // A ₦650,000/year home fits a ₦70,000/month budget; a ₦900,000/year one doesn't.
    expect(monthlyRent({ price: 650000, rentPeriod: 'year' }) <= 70000).toBe(true);
    expect(monthlyRent({ price: 900000, rentPeriod: 'year' }) <= 70000).toBe(false);
  });
  it('gives yearly rent a monthly hint and a matching label', () => {
    expect(monthlyEquivalentText({ price: 650000, currency: 'NGN', rentPeriod: 'year' })).toBe('about ₦54,167 a month');
    expect(monthlyEquivalentText({ price: 50000, currency: 'NGN' })).toBeNull();
    expect(rentLabel({ rentPeriod: 'year' })).toBe('Yearly rent');
    expect(rentLabel({})).toBe('Monthly rent');
  });
});

describe('monthly instalments', () => {
  const even = { price: 960000, currency: 'NGN', rentPeriod: 'year' as const, monthlyInstalments: true };
  it('are only accepted on yearly listings whose landlord turned them on', () => {
    expect(acceptsMonthlyInstalments(even)).toBe(true);
    expect(acceptsMonthlyInstalments({ ...even, monthlyInstalments: false })).toBe(false);
    expect(acceptsMonthlyInstalments({ rentPeriod: 'year' })).toBe(false);
    expect(acceptsMonthlyInstalments({ rentPeriod: 'month', monthlyInstalments: true })).toBe(false);
    expect(acceptsMonthlyInstalments({ monthlyInstalments: true })).toBe(false);
    expect(acceptsMonthlyInstalments(null)).toBe(false);
  });
  it('are a twelfth of the yearly rent, rounded up to the kobo', () => {
    expect(monthlyInstalment(even)).toBe(80000);
    expect(monthlyInstalment({ ...even, price: 650000 })).toBe(54166.67);
    expect(monthlyInstalment({ ...even, price: 100 })).toBe(8.34);
    expect(monthlyInstalment({ ...even, price: 0 })).toBeNull();
    expect(monthlyInstalment({ price: 960000, rentPeriod: 'year' })).toBeNull();
  });
  it('are described beside the rent', () => {
    expect(monthlyInstalmentsText(even)).toBe('monthly instalments of ₦80,000 accepted');
    expect(rentTermsText(even)).toBe('₦960,000 a year · monthly instalments of ₦80,000 accepted');
    expect(rentTermsText({ ...even, price: 650000 })).toBe('₦650,000 a year · monthly instalments of ₦54,166.67 accepted');
    expect(rentTermsText({ price: 960000, currency: 'NGN', rentPeriod: 'year' })).toBe('₦960,000 a year');
    expect(monthlyInstalmentsText({ price: 45000, currency: 'NGN', monthlyInstalments: true })).toBeNull();
  });
  it('lower the least a student pays to move in', () => {
    expect(moveInCostByInstalment({ ...even, cautionFee: 50000 })).toBe(130000);
    expect(moveInCostByInstalment(even)).toBe(80000);
    expect(moveInCostByInstalment({ price: 960000, currency: 'NGN', rentPeriod: 'year' })).toBeNull();
  });
});
