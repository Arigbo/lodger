/**
 * Listing photos in the add-property wizard. Each photo is uploaded as soon
 * as it is chosen and saved to the draft, so nothing is lost if the page
 * closes. A photo has a label that fits student homes (self-contains, rooms
 * and hostels), and the first photo is the cover students see first.
 */

export const PHOTO_LABELS = [
  { value: 'room', label: 'Room', hint: 'Where the student sleeps and studies' },
  { value: 'bathroom', label: 'Bathroom & toilet', hint: 'Own or shared' },
  { value: 'kitchen', label: 'Kitchen / cooking area', hint: 'Own kitchen, kitchenette or shared cooking space' },
  { value: 'building', label: 'Building & compound', hint: 'Outside, gate, corridor or compound' },
  { value: 'other', label: 'Other', hint: 'Anything else worth showing' },
] as const;

export type PhotoLabel = (typeof PHOTO_LABELS)[number]['value'];

export type ListingPhoto = { url: string; label: PhotoLabel };

/** The most photos one listing can have (keeps pages fast on mobile data). */
export const MAX_LISTING_PHOTOS = 20;

/** The most videos one listing can have (each is checked as a few frames). */
export const MAX_LISTING_VIDEOS = 5;

const LABEL_VALUES = new Set<string>(PHOTO_LABELS.map((l) => l.value));

export const photoLabelText = (label: string): string =>
  PHOTO_LABELS.find((l) => l.value === label)?.label ?? 'Other';

/**
 * Media saved with a draft. `photos` is the current shape; drafts saved
 * before it have one URL per fixed slot (kitchen, livingRoom, ...).
 */
export type DraftMedia = {
  photos?: ListingPhoto[];
  video?: string;
  kitchen?: string;
  livingRoom?: string;
  bedroom?: string;
  bathroom?: string;
  other?: string;
};

/** Old fixed slots, in the order they become photos (room first, so it is the cover). */
const LEGACY_SLOTS: { key: keyof DraftMedia; label: PhotoLabel }[] = [
  { key: 'bedroom', label: 'room' },
  { key: 'livingRoom', label: 'room' },
  { key: 'bathroom', label: 'bathroom' },
  { key: 'kitchen', label: 'kitchen' },
  { key: 'other', label: 'other' },
];

/** The draft's photos, cover first, reading older one-per-slot drafts too. */
export function draftPhotos(media: DraftMedia | null | undefined): ListingPhoto[] {
  if (!media) return [];
  if (Array.isArray(media.photos)) {
    return media.photos
      .filter((p): p is ListingPhoto => !!p && typeof p.url === 'string' && !!p.url)
      .map((p) => ({ url: p.url, label: LABEL_VALUES.has(p.label) ? p.label : 'other' }));
  }
  return LEGACY_SLOTS.flatMap(({ key, label }) => {
    const url = media[key];
    return typeof url === 'string' && url ? [{ url, label }] : [];
  });
}

/** Every stored file behind a draft (to clean up when it is deleted). */
export function draftMediaUrls(media: DraftMedia | null | undefined): string[] {
  const urls = [...draftPhotos(media).map((p) => p.url), ...(media?.video ? [media.video] : [])];
  // Older drafts may also list slot URLs alongside photos.
  for (const { key } of LEGACY_SLOTS) {
    const url = media?.[key];
    if (typeof url === 'string' && url) urls.push(url);
  }
  return [...new Set(urls)];
}

/** Makes the photo at `index` the cover (first), keeping the others in order. */
export function makeCover(photos: ListingPhoto[], index: number): ListingPhoto[] {
  if (index <= 0 || index >= photos.length) return photos;
  return [photos[index], ...photos.slice(0, index), ...photos.slice(index + 1)];
}

/** Adds newly uploaded photos, skipping duplicates and anything past the limit. */
export function addPhotos(photos: ListingPhoto[], added: ListingPhoto[], max = MAX_LISTING_PHOTOS): ListingPhoto[] {
  const seen = new Set(photos.map((p) => p.url));
  const next = [...photos];
  for (const photo of added) {
    if (next.length >= max) break;
    if (seen.has(photo.url)) continue;
    seen.add(photo.url);
    next.push(photo);
  }
  return next;
}

/** Image URLs for the published listing, cover first. */
export const photoUrls = (photos: ListingPhoto[]): string[] => photos.map((p) => p.url);

/**
 * The label to suggest for the next photo: the first kind not shown yet, in
 * the order students look for them (room, bathroom, kitchen, building).
 */
export function suggestedLabel(photos: ListingPhoto[]): PhotoLabel {
  const have = new Set(photos.map((p) => p.label));
  return (['room', 'bathroom', 'kitchen', 'building'] as const).find((l) => !have.has(l)) ?? 'other';
}
