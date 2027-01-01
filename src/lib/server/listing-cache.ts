import 'server-only';
import { revalidatePath, revalidateTag } from 'next/cache';

/**
 * Expires the shared listing cache (src/lib/data/properties.ts) and the
 * pre-built browse and listing pages, so a change shows straight away instead
 * of at the next scheduled refresh (15 minutes for lists, 5 for a listing).
 */
export function revalidateListingPages(propertyId?: string | null) {
  revalidateTag('properties', { expire: 0 });
  for (const path of ['/', '/properties', '/student/properties']) revalidatePath(path);
  if (propertyId) {
    revalidatePath(`/properties/${propertyId}`);
    revalidatePath(`/student/properties/${propertyId}`);
  }
}

/** Firestore ids we accept in URLs and bodies. */
export const isDocId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
