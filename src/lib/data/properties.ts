import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { getAdminDb, isAdminConfigured } from '@/firebase/admin';
import { isListingLive } from '@/lib/listing-moderation';
import type { Property } from '@/types';

/**
 * Server-side property reads (Firebase Admin SDK). Used by public pages,
 * metadata and the sitemap. Every function degrades gracefully when admin
 * credentials are missing (e.g. local builds) so pages still render.
 */

/** Whether server-side reads are possible in this environment. */
export const canReadOnServer = isAdminConfigured;

/** Converts Firestore Timestamps into ISO strings so data is serialisable. */
function serialize<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, v) =>
      v && typeof v === 'object' && typeof v.toDate === 'function' ? v.toDate().toISOString() : v,
    ),
  );
}

function toProperty(id: string, data: FirebaseFirestore.DocumentData): Property {
  return serialize({ ...data, id } as Property);
}

/*
 * Public listing data is cached on the server and shared by every visitor, so
 * Firestore is read once per cache period instead of once per page view. On
 * the free Spark plan (50,000 reads a day) this is what lets the site serve
 * thousands of visitors: a load test with 1,000 students used 4x the daily
 * quota when every visit read the listings itself. Failures throw inside the
 * cached function so an error is never cached as an empty result.
 */

/** How long shared listing data is reused, in seconds. */
const LISTINGS_TTL = 15 * 60;
const LISTING_TTL = 5 * 60;
/** Upper bound on listings sent to the browse page, where filtering happens. */
export const BROWSE_LIMIT = 500;

const cachedPropertyById = unstable_cache(
  async (id: string): Promise<Property | null> => {
    const snap = await getAdminDb().collection('properties').doc(id).get();
    return snap.exists ? toProperty(snap.id, snap.data()!) : null;
  },
  ['property-by-id'],
  { revalidate: LISTING_TTL, tags: ['properties'] },
);

const cachedAvailableProperties = unstable_cache(
  async (limit: number): Promise<Property[]> => {
    const snap = await getAdminDb()
      .collection('properties')
      .where('status', '==', 'available')
      .limit(limit)
      .get();
    // Only listings that passed the publish gate (or predate it: no status means live).
    // Filtered here rather than in the query because Firestore can't match a missing field.
    return snap.docs.filter((doc) => isListingLive(doc.data())).map((doc) => toProperty(doc.id, doc.data()));
  },
  ['available-properties'],
  { revalidate: LISTINGS_TTL, tags: ['properties'] },
);

export const getPropertyById = cache(async (id: string): Promise<Property | null> => {
  if (!isAdminConfigured()) return null;
  try {
    return await cachedPropertyById(id);
  } catch (error) {
    console.error(`getPropertyById(${id}) failed:`, error);
    return null;
  }
});

export const getAvailableProperties = cache(async (limit = 24): Promise<Property[]> => {
  if (!isAdminConfigured()) return [];
  try {
    return await cachedAvailableProperties(limit);
  } catch (error) {
    console.error('getAvailableProperties failed:', error);
    return [];
  }
});

/**
 * What a listing card and the browse filters need, without the description,
 * rules, lease text or extra photos. Keeps the browse page small on mobile data.
 */
export function toListingSummary(p: Property): Property {
  const cover = p.images?.find(Boolean);
  return {
    id: p.id, title: p.title, price: p.price, currency: p.currency, type: p.type, status: p.status,
    location: p.location, bedrooms: p.bedrooms, bathrooms: p.bathrooms, area: p.area,
    amenities: p.amenities ?? [], images: cover ? [cover] : [], landlordId: p.landlordId,
    description: '', rules: [],
    rentPeriod: p.rentPeriod, cautionFee: p.cautionFee ?? null, leaseMonths: p.leaseMonths ?? null,
    ...(p.monthlyInstalments === true ? { monthlyInstalments: true } : {}),
    landlordVerifiedAt: p.landlordVerifiedAt ?? null,
  };
}

/** Every available, live listing for the browse page, as card-sized summaries. */
export async function getBrowseListings(): Promise<Property[]> {
  return (await getAvailableProperties(BROWSE_LIMIT)).map(toListingSummary);
}

/** Up to `count` other available homes in the same city, from the shared cache. */
export async function getSimilarProperties(property: Property, count = 4): Promise<Property[]> {
  const all = await getAvailableProperties(BROWSE_LIMIT);
  return all
    .filter((p) => p.id !== property.id && p.location?.city === property.location?.city)
    .slice(0, count)
    .map(toListingSummary);
}

/** Lightweight listing of every available, live property for the sitemap. */
export async function getPropertySitemapEntries(): Promise<{ id: string; updatedAt?: string }[]> {
  if (!isAdminConfigured()) return [];
  try {
    const snap = await getAdminDb()
      .collection('properties')
      .where('status', '==', 'available')
      .select('updatedAt', 'createdAt', 'moderationStatus')
      .get();
    return snap.docs.filter((doc) => isListingLive(doc.data())).map((doc) => {
      const data = serialize(doc.data()) as { updatedAt?: string; createdAt?: string };
      return { id: doc.id, updatedAt: data.updatedAt || data.createdAt };
    });
  } catch (error) {
    console.error('getPropertySitemapEntries failed:', error);
    return [];
  }
}
