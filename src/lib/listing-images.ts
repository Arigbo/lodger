import type { Property } from "@/types";

/**
 * Listing photo rules, shared by the new-listing wizard, the listing editor
 * and the pages students see. The publish gate (POST /api/properties/publish)
 * enforces the minimum on the server; browsers can't write photos directly.
 */
export const MIN_LISTING_PHOTOS = 3;

/** Shown on listings that have no photos yet, always labelled as an example. */
export const FALLBACK_LISTING_IMAGES = [
  "/images/fallback/room-1.webp",
  "/images/fallback/room-2.webp",
  "/images/fallback/room-3.webp",
  "/images/fallback/room-4.webp",
] as const;

/** Picks the same fallback for a listing every time, so cards don't change between visits. */
export function fallbackListingImage(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return FALLBACK_LISTING_IMAGES[hash % FALLBACK_LISTING_IMAGES.length];
}

/** The listing's first photo, or a labelled example photo when it has none. */
export function listingCover(property: Pick<Property, "id" | "images">): { src: string; isFallback: boolean } {
  const first = property.images?.find(Boolean);
  return first ? { src: first, isFallback: false } : { src: fallbackListingImage(property.id), isFallback: true };
}
