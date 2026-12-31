import { NIGERIAN_UNIVERSITIES } from '@/data/nigerian-universities';
import { convertCurrency } from '@/lib/currencies';
import { monthlyRent } from '@/lib/rent';
import type { Property } from '@/types';

/**
 * "Notify me when a home is listed": a student saves the search that found
 * nothing (or that they want more of), and when a landlord publishes a
 * matching home, /api/properties/refresh writes them an in-app notification.
 *
 * Everything here is pure so the browser (creating alerts) and the server
 * (matching them on publish) share one set of rules, and tests can cover it.
 */
export type HomeAlert = {
  id: string;
  userId: string;
  /** A school's exact name, as saved on listings' `location.school`. */
  school?: string;
  /** An area, normalised (see `normaliseArea`): matched against a listing's city, state and address. */
  city?: string;
  /** What the student typed, kept for showing the alert back to them. */
  query?: string;
  /** Highest rent per month, in naira (yearly rent counts as a twelfth a month, as on the browse page). */
  maxPrice?: number;
  propertyType?: string;
  createdAt: string; // ISO string
  active: boolean;
};

export type HomeAlertCriteria = Pick<HomeAlert, 'school' | 'city' | 'query' | 'maxPrice' | 'propertyType'>;

/** Keep in sync with the `homeAlerts` rules in firestore.rules. */
export const HOME_ALERT_LIMITS = {
  school: 120,
  city: 80,
  query: 80,
  propertyType: 40,
  maxPrice: 1_000_000_000,
} as const;

/** At most this many students are notified about one new listing. */
export const MAX_ALERT_NOTIFICATIONS = 200;

/** Firestore `in` queries take at most 30 values. */
const MAX_AREA_KEYS = 30;

/** Lower case, no accents or punctuation, single spaces: "Akoka, Yaba " → "akoka yaba". */
export function normaliseArea(text: string | null | undefined): string {
  return (text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const clip = (value: string, max: number) => value.slice(0, max).trim();

/**
 * The school a search box text stands for, if it clearly names one:
 * "UNILAG" or "university of lagos" do, "Lagos" (several schools) and
 * "Akoka" (an area near UNILAG, not its name) don't.
 */
export function schoolForQuery(query: string): string | undefined {
  const q = normaliseArea(query);
  if (q.length < 2) return undefined;
  const byShort = NIGERIAN_UNIVERSITIES.find((u) => normaliseArea(u.short) === q);
  if (byShort) return byShort.name;
  if (q.length < 4) return undefined;
  const matches = NIGERIAN_UNIVERSITIES.filter((u) => normaliseArea(u.name).includes(q));
  return matches.length === 1 ? matches[0].name : undefined;
}

export type BrowseSearch = {
  school?: string;
  city?: string;
  state?: string;
  /** The search box text. */
  query?: string;
  /** Highest rent, in `currency`. */
  maxPrice?: number;
  currency?: string;
  propertyType?: string;
};

/**
 * Turns the browse page's filters into what an alert watches. Returns null
 * when the search has no place in it: an alert needs a school or an area,
 * because that is how new listings find their alerts.
 */
export function criteriaFromSearch(search: BrowseSearch): HomeAlertCriteria | null {
  const query = clip(search.query?.trim() ?? '', HOME_ALERT_LIMITS.query);
  const queryIsSchool = query ? schoolForQuery(query) : undefined;
  const school = clip(search.school?.trim() || queryIsSchool || '', HOME_ALERT_LIMITS.school);
  const areaText = search.city?.trim() || (query && !queryIsSchool ? query : '') || (!school ? search.state?.trim() : '') || '';
  const city = clip(normaliseArea(areaText), HOME_ALERT_LIMITS.city);
  if (!school && !city) return null;

  const criteria: HomeAlertCriteria = {};
  if (school) criteria.school = school;
  if (city) criteria.city = city;
  if (query) criteria.query = query;
  if (search.maxPrice && search.maxPrice > 0) {
    const naira = Math.round(convertCurrency(search.maxPrice, search.currency || 'NGN', 'NGN'));
    if (naira > 0) criteria.maxPrice = Math.min(naira, HOME_ALERT_LIMITS.maxPrice);
  }
  const type = search.propertyType?.trim();
  if (type && type !== 'any') criteria.propertyType = clip(type, HOME_ALERT_LIMITS.propertyType);
  return criteria;
}

/** Two searches that watch the same homes share a key, whatever was typed. */
export function alertKey(criteria: HomeAlertCriteria): string {
  return [
    `s:${normaliseArea(criteria.school)}`,
    `c:${criteria.city ?? ''}`,
    `p:${criteria.maxPrice ?? ''}`,
    `t:${(criteria.propertyType ?? '').toLowerCase()}`,
  ].join('|');
}

/** Small, stable string hash (cyrb53), in base 36. */
function hash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * One document per student per search, so tapping "Notify me" twice (or
 * on two devices) can never create a duplicate alert.
 */
export function homeAlertId(userId: string, criteria: HomeAlertCriteria): string {
  return `${userId}_${hash(alertKey(criteria))}`;
}

export function buildHomeAlert(userId: string, criteria: HomeAlertCriteria, now = new Date()): HomeAlert {
  return { ...criteria, id: homeAlertId(userId, criteria), userId, createdAt: now.toISOString(), active: true };
}

const titleCase = (text: string) => text.replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** "University of Lagos", "Akoka" or "“self contain”": the place an alert watches. */
export function alertPlaceLabel(criteria: HomeAlertCriteria): string {
  if (criteria.school) return criteria.school;
  if (criteria.query && normaliseArea(criteria.query) === criteria.city) return criteria.query;
  return titleCase(criteria.city ?? '');
}

/** One line for lists: "Near University of Lagos · Self Contain · Up to ₦300,000". */
export function describeAlert(criteria: HomeAlertCriteria, formatNaira: (amount: number) => string): string {
  const parts = [
    criteria.school ? `Near ${criteria.school}` : `Around ${alertPlaceLabel(criteria)}`,
    criteria.school && criteria.city ? `around ${titleCase(criteria.city)}` : '',
    criteria.propertyType ?? '',
    criteria.maxPrice ? `Up to ${formatNaira(criteria.maxPrice)} a month` : '',
  ];
  return parts.filter(Boolean).join(' · ');
}

type ListingForMatch = Pick<Property, 'landlordId' | 'price' | 'currency' | 'type'> & Partial<Pick<Property, 'rentPeriod'>> & {
  location?: Partial<Property['location']> | null;
};

/**
 * Values to look a listing's area up by (`city in [...]`): its city and
 * state, each comma-separated part of its address, then single words.
 */
export function areaKeysForListing(listing: ListingForMatch): string[] {
  const loc = listing.location ?? {};
  const raw = [loc.city, loc.state, loc.address].filter((v): v is string => typeof v === 'string');
  const whole = raw.map(normaliseArea);
  const parts = raw.flatMap((v) => v.split(',')).map(normaliseArea);
  const words = parts.flatMap((p) => p.split(' ')).filter((w) => w.length >= 3 && !/^\d+$/.test(w));
  const keys = [...new Set([...whole, ...parts, ...words])].filter((k) => k.length > 0 && k.length <= HOME_ALERT_LIMITS.city);
  return keys.slice(0, MAX_AREA_KEYS);
}

/** Whether a new listing is what this alert is waiting for. Mirrors the browse page's filters. */
export function alertMatchesListing(alert: HomeAlert, listing: ListingForMatch): boolean {
  if (!alert.active || !alert.userId) return false;
  if (alert.userId === listing.landlordId) return false;
  if (!alert.school && !alert.city) return false;
  const loc = listing.location ?? {};
  if (alert.school && normaliseArea(loc.school) !== normaliseArea(alert.school)) return false;
  if (alert.city) {
    const haystack = [loc.city, loc.state, loc.address].map(normaliseArea).join(' | ');
    if (!haystack.includes(alert.city)) return false;
  }
  if (alert.maxPrice) {
    const naira = convertCurrency(monthlyRent(listing), listing.currency || 'NGN', 'NGN');
    if (naira > alert.maxPrice) return false;
  }
  if (alert.propertyType && alert.propertyType !== listing.type) return false;
  return true;
}

/**
 * The students to notify about a new listing: one each, however many of
 * their alerts match, never the landlord, at most `cap`.
 */
export function selectAlertRecipients(alerts: HomeAlert[], listing: ListingForMatch, cap = MAX_ALERT_NOTIFICATIONS): string[] {
  const recipients = new Set<string>();
  for (const alert of alerts) {
    if (recipients.size >= cap) break;
    if (alertMatchesListing(alert, listing)) recipients.add(alert.userId);
  }
  return [...recipients];
}
