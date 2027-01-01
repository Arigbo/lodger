import { describe, expect, it } from 'vitest';
import {
  alertKey,
  alertMatchesListing,
  alertPlaceLabel,
  areaKeysForListing,
  buildHomeAlert,
  criteriaFromSearch,
  describeAlert,
  homeAlertId,
  normaliseArea,
  schoolForQuery,
  selectAlertRecipients,
  type HomeAlert,
} from './home-alerts';

const listing = {
  landlordId: 'landlord-1',
  price: 250000,
  currency: 'NGN',
  type: 'Self Contain' as const,
  location: {
    address: '12 Herbert Macaulay Way, Akoka',
    city: 'Yaba',
    state: 'Lagos',
    country: 'Nigeria',
    zip: '',
    school: 'University of Lagos',
  },
};

const alert = (overrides: Partial<HomeAlert> = {}): HomeAlert => ({
  id: 'a1',
  userId: 'student-1',
  createdAt: '2026-12-01T00:00:00.000Z',
  active: true,
  ...overrides,
});

describe('criteriaFromSearch', () => {
  it('uses the school filter', () => {
    expect(criteriaFromSearch({ school: 'University of Lagos' })).toEqual({ school: 'University of Lagos' });
  });

  it('turns a search for a school abbreviation into that school', () => {
    expect(criteriaFromSearch({ query: 'UNILAG' })).toEqual({ school: 'University of Lagos', query: 'UNILAG' });
    expect(schoolForQuery('uniport')).toBe('University of Port Harcourt');
  });

  it('treats an area, or text that fits many schools, as an area', () => {
    expect(criteriaFromSearch({ query: 'Akoka' })).toEqual({ city: 'akoka', query: 'Akoka' });
    expect(criteriaFromSearch({ query: 'Lagos' })).toEqual({ city: 'lagos', query: 'Lagos' });
    expect(schoolForQuery('lagos')).toBeUndefined();
  });

  it('falls back to the state, and needs a place', () => {
    expect(criteriaFromSearch({ state: 'Rivers' })).toEqual({ city: 'rivers' });
    expect(criteriaFromSearch({ maxPrice: 100000, propertyType: 'Flat' })).toBeNull();
    expect(criteriaFromSearch({ query: '   ' })).toBeNull();
  });

  it('keeps price in naira and the property type, ignoring "any"', () => {
    expect(criteriaFromSearch({ school: 'University of Lagos', maxPrice: 300000, currency: 'NGN', propertyType: 'Flat' })).toEqual({
      school: 'University of Lagos',
      maxPrice: 300000,
      propertyType: 'Flat',
    });
    expect(criteriaFromSearch({ school: 'University of Lagos', propertyType: 'any' })).toEqual({ school: 'University of Lagos' });
    const fromUsd = criteriaFromSearch({ school: 'University of Lagos', maxPrice: 100, currency: 'USD' });
    expect(fromUsd?.maxPrice).toBeGreaterThan(100);
  });

  it('clips long text to the limits the rules allow', () => {
    const c = criteriaFromSearch({ query: 'x'.repeat(500) });
    expect(c?.query?.length).toBeLessThanOrEqual(80);
    expect(c?.city?.length).toBeLessThanOrEqual(80);
  });
});

describe('alert IDs', () => {
  it('match for the same search however it was typed', () => {
    const a = criteriaFromSearch({ query: 'UNILAG' })!;
    const b = criteriaFromSearch({ school: 'University of Lagos' })!;
    expect(alertKey(a)).toBe(alertKey(b));
    expect(homeAlertId('u1', a)).toBe(homeAlertId('u1', b));
  });

  it('differ between students and between searches', () => {
    const a = criteriaFromSearch({ school: 'University of Lagos' })!;
    const b = criteriaFromSearch({ school: 'University of Lagos', maxPrice: 200000 })!;
    expect(homeAlertId('u1', a)).not.toBe(homeAlertId('u2', a));
    expect(homeAlertId('u1', a)).not.toBe(homeAlertId('u1', b));
    expect(homeAlertId('u1', a)).toMatch(/^u1_[a-z0-9]+$/);
  });

  it('builds an active alert document', () => {
    const doc = buildHomeAlert('u1', { school: 'University of Lagos' }, new Date('2026-12-30T10:00:00Z'));
    expect(doc).toEqual({
      id: homeAlertId('u1', { school: 'University of Lagos' }),
      userId: 'u1',
      school: 'University of Lagos',
      createdAt: '2026-12-30T10:00:00.000Z',
      active: true,
    });
  });
});

describe('alertMatchesListing', () => {
  it('matches on school, area, price and type', () => {
    expect(alertMatchesListing(alert({ school: 'University of Lagos' }), listing)).toBe(true);
    expect(alertMatchesListing(alert({ school: 'university of lagos' }), listing)).toBe(true);
    expect(alertMatchesListing(alert({ city: 'akoka' }), listing)).toBe(true);
    expect(alertMatchesListing(alert({ city: 'lagos' }), listing)).toBe(true);
    expect(alertMatchesListing(alert({ school: 'University of Lagos', maxPrice: 250000, propertyType: 'Self Contain' }), listing)).toBe(true);
  });

  it('rejects a different school, area, type or a lower budget', () => {
    expect(alertMatchesListing(alert({ school: 'University of Port Harcourt' }), listing)).toBe(false);
    expect(alertMatchesListing(alert({ city: 'choba' }), listing)).toBe(false);
    expect(alertMatchesListing(alert({ school: 'University of Lagos', maxPrice: 200000 }), listing)).toBe(false);
    expect(alertMatchesListing(alert({ school: 'University of Lagos', propertyType: 'Flat' }), listing)).toBe(false);
    expect(alertMatchesListing(alert({ school: 'University of Lagos', city: 'choba' }), listing)).toBe(false);
  });

  it('compares yearly rent with a monthly budget per month', () => {
    const yearly = { ...listing, price: 650000, rentPeriod: 'year' as const };
    expect(alertMatchesListing(alert({ school: 'University of Lagos', maxPrice: 70000 }), yearly)).toBe(true);
    expect(alertMatchesListing(alert({ school: 'University of Lagos', maxPrice: 50000 }), yearly)).toBe(false);
  });

  it('compares prices in naira', () => {
    expect(alertMatchesListing(alert({ school: 'University of Lagos', maxPrice: 100000 }), { ...listing, price: 1000, currency: 'USD' })).toBe(false);
  });

  it('skips turned-off alerts, alerts with no place, and the landlord', () => {
    expect(alertMatchesListing(alert({ school: 'University of Lagos', active: false }), listing)).toBe(false);
    expect(alertMatchesListing(alert({ maxPrice: 500000 }), listing)).toBe(false);
    expect(alertMatchesListing(alert({ school: 'University of Lagos', userId: 'landlord-1' }), listing)).toBe(false);
  });
});

describe('areaKeysForListing', () => {
  it('has the city, state, address parts and words, normalised', () => {
    const keys = areaKeysForListing(listing);
    expect(keys).toEqual(expect.arrayContaining(['yaba', 'lagos', 'akoka', '12 herbert macaulay way', 'herbert']));
    expect(keys).not.toContain('12');
    expect(keys.every((k) => k === normaliseArea(k))).toBe(true);
  });

  it('stays within what an `in` query takes', () => {
    const long = { ...listing, location: { ...listing.location, address: Array.from({ length: 60 }, (_, i) => `place${i}`).join(', ') } };
    expect(areaKeysForListing(long).length).toBeLessThanOrEqual(30);
  });

  it('finds every area alert criteriaFromSearch can make for the listing', () => {
    for (const query of ['Akoka', 'Yaba', 'Lagos']) {
      const c = criteriaFromSearch({ city: query })!;
      expect(areaKeysForListing(listing)).toContain(c.city);
    }
  });
});

describe('selectAlertRecipients', () => {
  it('notifies each matching student once, never the landlord, up to the cap', () => {
    const alerts = [
      alert({ id: '1', userId: 's1', school: 'University of Lagos' }),
      alert({ id: '2', userId: 's1', city: 'akoka' }),
      alert({ id: '3', userId: 's2', city: 'yaba' }),
      alert({ id: '4', userId: 's3', school: 'University of Ibadan' }),
      alert({ id: '5', userId: 'landlord-1', school: 'University of Lagos' }),
      alert({ id: '6', userId: 's4', school: 'University of Lagos', active: false }),
    ];
    expect(selectAlertRecipients(alerts, listing)).toEqual(['s1', 's2']);
    expect(selectAlertRecipients(alerts, listing, 1)).toEqual(['s1']);
  });

  it('caps a crowd of matches', () => {
    const many = Array.from({ length: 500 }, (_, i) => alert({ id: `${i}`, userId: `s${i}`, school: 'University of Lagos' }));
    expect(selectAlertRecipients(many, listing)).toHaveLength(200);
  });
});

describe('labels', () => {
  it('names the place and sums up the alert', () => {
    expect(alertPlaceLabel({ school: 'University of Lagos' })).toBe('University of Lagos');
    expect(alertPlaceLabel({ city: 'akoka', query: 'Akoka' })).toBe('Akoka');
    expect(alertPlaceLabel({ city: 'port harcourt' })).toBe('Port Harcourt');
    const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;
    expect(describeAlert({ school: 'University of Lagos', propertyType: 'Self Contain', maxPrice: 300000 }, naira)).toBe(
      'Near University of Lagos · Self Contain · Up to ₦300,000 a month',
    );
    expect(describeAlert({ city: 'akoka' }, naira)).toBe('Around Akoka');
  });
});
