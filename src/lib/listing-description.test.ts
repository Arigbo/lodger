import { describe, expect, it } from 'vitest';
import { areaFromListing, generateListingDescription, listJoin } from './listing-description';

describe('areaFromListing', () => {
  it('uses the area in the address, not the wider city', () => {
    expect(areaFromListing({ address: '12 Pedro Road, Akoka', city: 'Yaba', state: 'Lagos' })).toBe('Akoka');
    expect(areaFromListing({ address: '12 Pedro Road, Akoka, Yaba, Lagos', city: 'Yaba', state: 'Lagos' })).toBe('Akoka');
  });

  it('finds Choba in "Off East-West Road, Choba"', () => {
    expect(areaFromListing({ address: 'Off East-West Road, Choba', city: 'Port Harcourt', state: 'Rivers' })).toBe('Choba');
  });

  it('falls back to the area at the end of the title', () => {
    expect(areaFromListing({ address: '5 Unity Street', title: 'New Self-Contain Rooms at Emeka Lodge, Alakahia (5 mins to UNIPORT)', city: 'Port Harcourt' })).toBe('Alakahia');
  });

  it('falls back to the city', () => {
    expect(areaFromListing({ address: '5 Unity Street', title: 'Room near campus', city: 'Nsukka' })).toBe('Nsukka');
  });
});

describe('listJoin', () => {
  it('joins with commas and "and"', () => {
    expect(listJoin([])).toBe('');
    expect(listJoin(['Wi-Fi'])).toBe('Wi-Fi');
    expect(listJoin(['A', 'B', 'C'])).toBe('A, B and C');
  });
});

describe('generateListingDescription', () => {
  const grace = {
    title: 'Self contain near UNILAG',
    type: 'Self Contain',
    bedrooms: 1,
    bathrooms: 1,
    address: '12 Pedro Road, Akoka',
    city: 'Yaba',
    state: 'Lagos',
    country: 'Nigeria',
    school: 'University of Lagos',
    price: 650000,
    currency: 'NGN',
    rentPeriod: 'year',
    cautionFee: 50000,
    leaseMonths: 12,
    amenities: ['Borehole water', 'Prepaid meter', 'Wi-Fi', 'Fenced and gated', 'Security guard', 'Own kitchen', 'Furnished'],
  };

  it('writes a plain, student-focused description with the real area and money', () => {
    const text = generateListingDescription(grace);
    expect(text).toContain('A self-contain in Akoka, near University of Lagos.');
    expect(text).toContain('Rent is ₦650,000 a year, plus a refundable caution fee of ₦50,000.');
    expect(text).toContain('The lease is for 1 year.');
    expect(text).not.toContain('Yaba');
  });

  it('lists every amenity instead of "and 2 more"', () => {
    const text = generateListingDescription(grace);
    expect(text).not.toMatch(/and \d+ more/);
    expect(text).toContain('What you get: Borehole water, Prepaid meter, Wi-Fi, Fenced and gated, Security guard, Own kitchen and Furnished.');
  });

  it('has no estate-agent hype', () => {
    const text = generateListingDescription(grace).toLowerCase();
    for (const phrase of ['young professionals', 'ample', 'stunning', 'beautiful', 'prime location', 'welcome to', 'lifestyle']) {
      expect(text).not.toContain(phrase);
    }
  });

  it('describes hostels and flats plainly', () => {
    expect(generateListingDescription({ type: 'Hostel', city: 'Choba', bedrooms: 1 })).toMatch(/^A room in a hostel in Choba\./);
    expect(generateListingDescription({ type: 'Flat', bedrooms: 2, bathrooms: 2, city: 'Bariga' })).toContain('A 2-bedroom flat in Bariga. It has 2 bedrooms and 2 bathrooms.');
  });

  it("doesn't guess the rent period when it wasn't chosen", () => {
    expect(generateListingDescription({ type: 'Studio', price: 300000, currency: 'NGN' })).toContain('Rent is ₦300,000.');
  });

  it('says when yearly rent can be paid in monthly instalments', () => {
    expect(generateListingDescription({ type: 'Studio', price: 960000, currency: 'NGN', rentPeriod: 'year', monthlyInstalments: true })).toContain(
      'Rent is ₦960,000 a year (monthly instalments of ₦80,000 accepted).',
    );
    // Only yearly rent can be paid in instalments.
    expect(generateListingDescription({ type: 'Studio', price: 80000, currency: 'NGN', rentPeriod: 'month', monthlyInstalments: true })).toContain(
      'Rent is ₦80,000 a month.',
    );
  });
});
