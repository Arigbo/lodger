import { describe, expect, it } from 'vitest';
import {
  CARD_MAX_MINOR_UNITS,
  exceedsCardLimit,
  instalmentRoundingExtra,
  isValidRentPeriods,
  leaseLengthMonths,
  maxRentPeriods,
  monthsCovered,
  monthsText,
  payByOptions,
  periodCountText,
  proratedRefund,
  rentChargeFor,
  rentPaymentAmount,
  rentPeriodOptions,
  resolvePayBy,
} from './rent-payments';

const monthly = { price: 45_000, currency: 'NGN', rentPeriod: 'month' as const };
const yearly = { price: 650_000, currency: 'NGN', rentPeriod: 'year' as const };

describe('rent payment amounts', () => {
  it('charges monthly rent per month', () => {
    expect(rentPaymentAmount(monthly, 1)).toBe(45_000);
    expect(rentPaymentAmount(monthly, 3)).toBe(135_000);
    expect(monthsCovered(monthly, 3)).toBe(3);
  });

  it('charges yearly rent per year, never times months', () => {
    expect(rentPaymentAmount(yearly, 1)).toBe(650_000);
    expect(rentPaymentAmount(yearly, 2)).toBe(1_300_000);
    expect(monthsCovered(yearly, 1)).toBe(12);
    expect(monthsCovered(yearly, 2)).toBe(24);
  });

  it('treats a listing without a period as monthly', () => {
    expect(rentPaymentAmount({ price: 30_000 }, 2)).toBe(60_000);
    expect(monthsCovered({ price: 30_000 }, 2)).toBe(2);
  });

  it('returns 0 for bad input', () => {
    expect(rentPaymentAmount(monthly, 0)).toBe(0);
    expect(rentPaymentAmount(monthly, 1.5)).toBe(0);
    expect(rentPaymentAmount({ price: Number.NaN }, 1)).toBe(0);
    expect(rentPaymentAmount({ price: -5 }, 1)).toBe(0);
  });
});

describe('how many periods can be paid at once', () => {
  it('allows up to 12 months of monthly rent', () => {
    expect(maxRentPeriods(monthly)).toBe(12);
    expect(rentPeriodOptions(monthly)).toHaveLength(12);
  });

  it('allows as many years as the lease runs, 1 to 3', () => {
    expect(maxRentPeriods(yearly, 12)).toBe(1);
    expect(maxRentPeriods(yearly, 6)).toBe(1);
    expect(maxRentPeriods(yearly, 24)).toBe(2);
    expect(maxRentPeriods(yearly, 60)).toBe(3);
    expect(rentPeriodOptions(yearly, 24)).toEqual([1, 2]);
  });

  it('validates the chosen count', () => {
    expect(isValidRentPeriods(yearly, 1, 12)).toBe(true);
    expect(isValidRentPeriods(yearly, 2, 12)).toBe(false);
    expect(isValidRentPeriods(monthly, 12)).toBe(true);
    expect(isValidRentPeriods(monthly, 13)).toBe(false);
    expect(isValidRentPeriods(monthly, '2')).toBe(false);
    expect(isValidRentPeriods(monthly, 0)).toBe(false);
  });
});

describe('lease length', () => {
  it('reads the lease dates', () => {
    expect(leaseLengthMonths({ startDate: '2026-01-15T00:00:00.000Z', endDate: '2027-01-15T00:00:00.000Z' })).toBe(12);
    expect(leaseLengthMonths({ startDate: '2026-01-01T00:00:00.000Z', endDate: '2028-01-01T00:00:00.000Z' })).toBe(24);
  });

  it('falls back to the listing, then 12', () => {
    expect(leaseLengthMonths(null, { price: 1, leaseMonths: 6 })).toBe(6);
    expect(leaseLengthMonths({ startDate: 'nope', endDate: '' }, null)).toBe(12);
  });
});

describe('wording', () => {
  it('names periods and months', () => {
    expect(periodCountText(yearly, 1)).toBe('1 year');
    expect(periodCountText(monthly, 3)).toBe('3 months');
    expect(monthsText(1)).toBe('1 month');
    expect(monthsText(12)).toBe('1 year');
    expect(monthsText(24)).toBe('2 years');
    expect(monthsText(18)).toBe('18 months');
  });
});

describe('card limit', () => {
  it('stops amounts over eight digits in kobo', () => {
    expect(exceedsCardLimit(CARD_MAX_MINOR_UNITS / 100)).toBe(false);
    expect(exceedsCardLimit(650_000)).toBe(false);
    expect(exceedsCardLimit(1_000_000)).toBe(true);
  });
});

describe('proratedRefund', () => {
  it('matches the old monthly calculation for monthly rent', () => {
    // 45 days: one 30-day month plus 15 days at a thirtieth of the rent.
    expect(proratedRefund(monthly, 45)).toBe(45_000 + 22_500);
  });

  it('uses the monthly equivalent of yearly rent', () => {
    // A full year left on ₦600,000/year is about ₦600,000, not 12 × ₦600,000.
    const rent = { price: 600_000, rentPeriod: 'year' as const };
    expect(proratedRefund(rent, 360)).toBe(600_000);
    expect(proratedRefund(rent, 30)).toBe(50_000);
    expect(proratedRefund(rent, 15)).toBe(25_000);
  });

  it('is 0 when nothing is paid ahead', () => {
    expect(proratedRefund(monthly, 0)).toBe(0);
    expect(proratedRefund(monthly, -3)).toBe(0);
    expect(proratedRefund(monthly, Number.NaN)).toBe(0);
  });
});

describe('rentChargeFor', () => {
  const lease = {
    tenantId: 'stu',
    landlordId: 'land',
    propertyId: 'home',
    status: 'active' as const,
    tenantSigned: true,
    startDate: '2026-01-01T00:00:00.000Z',
    endDate: '2027-01-01T00:00:00.000Z',
    currency: 'NGN',
  };
  const property = { ...yearly, landlordId: 'land' };

  it('prices a yearly rent payment from the stored listing', () => {
    expect(rentChargeFor({ uid: 'stu', lease, property, periods: 1 })).toEqual({
      ok: true,
      amount: 650_000,
      currency: 'NGN',
      periods: 1,
      payBy: 'year',
      months: 12,
      type: 'Rent',
    });
  });

  it('prices monthly rent and marks the first payment as lease activation', () => {
    const result = rentChargeFor({
      uid: 'stu',
      lease: { ...lease, status: 'pending' },
      property: { ...monthly, landlordId: 'land' },
      periods: 3,
    });
    expect(result).toMatchObject({ ok: true, amount: 135_000, months: 3, type: 'Lease Activation' });
  });

  it('refuses other tenants, mismatched landlords and closed leases', () => {
    expect(rentChargeFor({ uid: 'someone', lease, property, periods: 1 })).toMatchObject({ ok: false, status: 403 });
    expect(rentChargeFor({ uid: 'stu', lease, property: { ...property, landlordId: 'other' }, periods: 1 })).toMatchObject({ ok: false, status: 400 });
    expect(rentChargeFor({ uid: 'stu', lease: { ...lease, status: 'expired' }, property, periods: 1 })).toMatchObject({ ok: false, status: 409 });
    expect(
      rentChargeFor({ uid: 'stu', lease: { ...lease, status: 'pending', tenantSigned: false }, property, periods: 1 }),
    ).toMatchObject({ ok: false, status: 409 });
  });

  it('refuses more years than the lease runs, and bad counts', () => {
    expect(rentChargeFor({ uid: 'stu', lease, property, periods: 2 })).toMatchObject({ ok: false, status: 400 });
    expect(rentChargeFor({ uid: 'stu', lease, property, periods: '1' })).toMatchObject({ ok: false, status: 400 });
    expect(rentChargeFor({ uid: 'stu', lease, property: { ...property, price: 0 }, periods: 1 })).toMatchObject({ ok: false, status: 400 });
  });
});

describe('monthly instalments of yearly rent', () => {
  // ₦960,000 a year splits evenly: ₦80,000 a month.
  const even = { price: 960_000, currency: 'NGN', rentPeriod: 'year' as const, monthlyInstalments: true };
  // ₦650,000 a year doesn't: ₦54,166.666… rounds up to ₦54,166.67.
  const uneven = { ...yearly, monthlyInstalments: true };

  it('offers paying by the month only when a yearly listing accepts instalments', () => {
    expect(payByOptions(even)).toEqual(['year', 'month']);
    expect(payByOptions(yearly)).toEqual(['year']);
    expect(payByOptions({ ...yearly, monthlyInstalments: false })).toEqual(['year']);
    expect(payByOptions(monthly)).toEqual(['month']);
    // The flag means nothing on a monthly listing.
    expect(payByOptions({ ...monthly, monthlyInstalments: true })).toEqual(['month']);
  });

  it('checks the choice against the listing', () => {
    expect(resolvePayBy(even, 'month')).toBe('month');
    expect(resolvePayBy(even, 'year')).toBe('year');
    expect(resolvePayBy(even, undefined)).toBe('year');
    expect(resolvePayBy(yearly, 'month')).toBeNull();
    expect(resolvePayBy(monthly, 'year')).toBeNull();
    expect(resolvePayBy(monthly, undefined)).toBe('month');
    expect(resolvePayBy(even, 'week')).toBeNull();
    expect(resolvePayBy(even, 12)).toBeNull();
  });

  it('charges one instalment per month', () => {
    expect(rentPaymentAmount(even, 1, 'month')).toBe(80_000);
    expect(rentPaymentAmount(even, 3, 'month')).toBe(240_000);
    expect(rentPaymentAmount(even, 12, 'month')).toBe(960_000);
    expect(monthsCovered(even, 3, 'month')).toBe(3);
    expect(periodCountText(even, 3, 'month')).toBe('3 months');
    expect(periodCountText(even, 1, 'month')).toBe('1 month');
  });

  it('still charges the whole year when paying by the year', () => {
    expect(rentPaymentAmount(even, 1, 'year')).toBe(960_000);
    expect(rentPaymentAmount(even, 1)).toBe(960_000);
    expect(monthsCovered(even, 1, 'year')).toBe(12);
    expect(periodCountText(even, 1, 'year')).toBe('1 year');
  });

  it('rounds an uneven instalment up to the kobo, and says how much that adds', () => {
    expect(rentPaymentAmount(uneven, 1, 'month')).toBe(54_166.67);
    expect(rentPaymentAmount(uneven, 3, 'month')).toBe(162_500.01);
    expect(rentPaymentAmount(uneven, 12, 'month')).toBe(650_000.04);
    expect(instalmentRoundingExtra(uneven)).toBe(0.04);
    expect(instalmentRoundingExtra(even)).toBe(0);
    expect(instalmentRoundingExtra(yearly)).toBe(0);
    // Never more than 11 kobo a year.
    expect(instalmentRoundingExtra({ ...uneven, price: 1_000_000.01 })).toBeLessThanOrEqual(0.11);
  });

  it('refuses paying by the month when the landlord does not accept instalments', () => {
    expect(rentPaymentAmount(yearly, 1, 'month')).toBe(0);
    expect(maxRentPeriods(yearly, 12, 'month')).toBe(0);
    expect(rentPeriodOptions(yearly, 12, 'month')).toEqual([]);
    expect(isValidRentPeriods(yearly, 1, 12, 'month')).toBe(false);
  });

  it('allows 1 to 12 months at a time, never more months than the lease runs', () => {
    expect(maxRentPeriods(even, 12, 'month')).toBe(12);
    expect(maxRentPeriods(even, 24, 'month')).toBe(12);
    expect(maxRentPeriods(even, 6, 'month')).toBe(6);
    expect(rentPeriodOptions(even, 6, 'month')).toEqual([1, 2, 3, 4, 5, 6]);
    expect(isValidRentPeriods(even, 12, 12, 'month')).toBe(true);
    expect(isValidRentPeriods(even, 13, 24, 'month')).toBe(false);
    expect(isValidRentPeriods(even, 7, 6, 'month')).toBe(false);
    expect(isValidRentPeriods(even, 0, 12, 'month')).toBe(false);
    // Years stay capped by the lease as before.
    expect(maxRentPeriods(even, 24, 'year')).toBe(2);
    expect(maxRentPeriods(even, 24)).toBe(2);
  });

  it('leaves monthly listings unchanged', () => {
    const flagged = { ...monthly, monthlyInstalments: true };
    expect(maxRentPeriods(flagged)).toBe(12);
    expect(rentPaymentAmount(flagged, 3)).toBe(135_000);
    expect(rentPaymentAmount(flagged, 3, 'month')).toBe(135_000);
    expect(monthsCovered(flagged, 3)).toBe(3);
  });

  it('refunds rent paid ahead at the same monthly rate', () => {
    // Three months of ₦80,000 instalments paid ahead: 90 days is ₦240,000 back.
    expect(proratedRefund(even, 90)).toBe(rentPaymentAmount(even, 3, 'month'));
    expect(proratedRefund(even, 360)).toBe(960_000);
    // The kobo of rounding up are absorbed by rounding the refund to whole naira.
    expect(proratedRefund(uneven, 30)).toBe(54_167);
  });

  it('is priced on the server from the stored listing', () => {
    const lease = {
      tenantId: 'stu',
      landlordId: 'land',
      propertyId: 'home',
      status: 'active' as const,
      tenantSigned: true,
      startDate: '2026-01-01T00:00:00.000Z',
      endDate: '2027-01-01T00:00:00.000Z',
    };
    const property = { ...even, landlordId: 'land' };
    expect(rentChargeFor({ uid: 'stu', lease, property, periods: 3, payBy: 'month' })).toEqual({
      ok: true,
      amount: 240_000,
      currency: 'NGN',
      periods: 3,
      payBy: 'month',
      months: 3,
      type: 'Rent',
    });
    expect(rentChargeFor({ uid: 'stu', lease, property, periods: 1, payBy: 'year' })).toMatchObject({ ok: true, amount: 960_000, months: 12 });
    expect(rentChargeFor({ uid: 'stu', lease, property, periods: 1 })).toMatchObject({ ok: true, amount: 960_000, payBy: 'year' });
    expect(
      rentChargeFor({ uid: 'stu', lease: { ...lease, status: 'pending' }, property, periods: 1, payBy: 'month' }),
    ).toMatchObject({ ok: true, amount: 80_000, months: 1, type: 'Lease Activation' });
  });

  it('is refused on the server when the listing does not allow it, or runs past the lease', () => {
    const lease = {
      tenantId: 'stu',
      landlordId: 'land',
      propertyId: 'home',
      status: 'active' as const,
      tenantSigned: true,
      startDate: '2026-01-01T00:00:00.000Z',
      endDate: '2026-07-01T00:00:00.000Z',
    };
    // No instalments on this listing: by the month is refused, whatever the amount.
    expect(rentChargeFor({ uid: 'stu', lease, property: { ...yearly, landlordId: 'land' }, periods: 1, payBy: 'month' })).toMatchObject({
      ok: false,
      status: 400,
    });
    const property = { ...even, landlordId: 'land' };
    // A six-month lease: at most six instalments.
    expect(rentChargeFor({ uid: 'stu', lease, property, periods: 6, payBy: 'month' })).toMatchObject({ ok: true, amount: 480_000 });
    expect(rentChargeFor({ uid: 'stu', lease, property, periods: 7, payBy: 'month' })).toMatchObject({ ok: false, status: 400 });
    expect(rentChargeFor({ uid: 'stu', lease, property, periods: 1, payBy: 'fortnight' })).toMatchObject({ ok: false, status: 400 });
    expect(rentChargeFor({ uid: 'stu', lease, property: { ...monthly, landlordId: 'land' }, periods: 1, payBy: 'year' })).toMatchObject({
      ok: false,
      status: 400,
    });
  });
});
