import type { Timestamp } from 'firebase/firestore';
import type { FormValues } from '@/app/landlord/properties/new/schemas';
import type { Property } from '@/types';
import type { DraftMedia } from '@/lib/listing-photos';
import { acceptsMonthlyInstalments } from '@/lib/rent';

/** Form values as saved with a draft (photos and video live in `media`). */
export type DraftValues = Partial<FormValues>;

/**
 * An unpublished listing. Stored in its own owner-only `propertyDrafts`
 * collection so drafts never appear in public listings or student queries.
 */
export type PropertyDraft = {
  id: string;
  landlordId: string;
  title: string;
  /** Wizard step to resume at (1-based). */
  step: number;
  values: DraftValues;
  media: DraftMedia;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
};

/** File inputs from older versions of the wizard; never saved. */
const LEGACY_FILE_FIELDS = new Set(['kitchenImage', 'livingRoomImage', 'bedroomImage', 'bathroomImage', 'otherImage', 'propertyVideo']);

/** Strips files and `undefined` (Firestore rejects both) from form values. */
export function toDraftValues(values: Partial<FormValues> & Record<string, unknown>): DraftValues {
  const entries = Object.entries(values).filter(([key, value]) => !LEGACY_FILE_FIELDS.has(key) && value !== undefined);
  return JSON.parse(JSON.stringify(Object.fromEntries(entries))) as DraftValues;
}

/** How far through the wizard a draft is, as a 0–100 percentage. */
export function draftProgress(draft: Pick<PropertyDraft, 'step'>, totalSteps: number): number {
  return Math.round((Math.max(0, Math.min(draft.step - 1, totalSteps)) / totalSteps) * 100);
}

/**
 * Removes a trailing "(Room 3)"-style suffix (or " - Room 3") from a title,
 * so a copied listing doesn't claim the original's room number.
 */
export function stripTitleSuffix(title: string): string {
  const stripped = title
    .replace(/\s*\([^()]*\)\s*$/, '')
    .replace(/\s*[-–—,]\s*(room|flat|unit|apartment|apt|no\.?)\s*\w+\s*$/i, '')
    .trim();
  return stripped || title.trim();
}

/**
 * Wizard values for a copy of an existing listing: everything except the
 * photos, video and the title's room suffix (for landlords with several
 * similar rooms in one building).
 */
export function draftValuesFromProperty(property: Property): DraftValues {
  return toDraftValues({
    title: stripTitleSuffix(property.title || ''),
    description: property.description || '',
    price: property.price || 0,
    currency: property.currency || 'NGN',
    rentPeriod: property.rentPeriod === 'year' ? 'year' : property.rentPeriod === 'month' ? 'month' : undefined,
    monthlyInstalments: acceptsMonthlyInstalments(property),
    cautionFee: property.cautionFee ?? '',
    leaseMonths: property.leaseMonths ?? 12,
    type: property.type as FormValues['type'],
    address: property.location?.address || '',
    country: property.location?.country || '',
    city: property.location?.city || '',
    state: property.location?.state || '',
    zip: property.location?.zip || '',
    school: property.location?.school || '',
    lat: property.location?.lat ?? '',
    lng: property.location?.lng ?? '',
    bedrooms: property.bedrooms ?? 1,
    bathrooms: property.bathrooms ?? 1,
    amenities: property.amenities || [],
    rules: (property.rules || []).join('\n'),
    leaseTemplate: property.leaseTemplate || '',
  });
}
