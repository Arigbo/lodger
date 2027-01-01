import type { CheckResult } from '@/lib/listing-moderation';

/**
 * Photo checks: duplicates by perceptual hash (dHash, computed on the server
 * from the stored image), and safety/relevance from the automatic media
 * check (src/lib/server/image-moderation.ts).
 */

/** dHash needs a 9×8 grayscale image: 72 bytes, row by row. */
export const DHASH_WIDTH = 9;
export const DHASH_HEIGHT = 8;

/**
 * Difference hash: each bit says whether a pixel is brighter than its right
 * neighbour. Resizing, recompressing or small edits barely change it, so the
 * same photo uploaded twice gets the same (or a very close) hash.
 */
export function dHash(gray: ArrayLike<number>): string {
  if (gray.length !== DHASH_WIDTH * DHASH_HEIGHT) throw new Error(`dHash needs ${DHASH_WIDTH * DHASH_HEIGHT} pixels, got ${gray.length}`);
  let hex = '';
  for (let y = 0; y < DHASH_HEIGHT; y++) {
    let byte = 0;
    for (let x = 0; x < DHASH_WIDTH - 1; x++) {
      const i = y * DHASH_WIDTH + x;
      byte = (byte << 1) | (gray[i] > gray[i + 1] ? 1 : 0);
    }
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

const POPCOUNT = Array.from({ length: 16 }, (_, n) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1) + ((n >> 3) & 1));

/** Bits that differ between two 64-bit hex hashes. */
export function hammingDistance(a: string, b: string): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  let d = 0;
  for (let i = 0; i < a.length; i++) d += POPCOUNT[parseInt(a[i], 16) ^ parseInt(b[i], 16)];
  return d;
}

/** Photos this close (bits out of 64) count as the same photo. */
export const DUPLICATE_PHOTO_DISTANCE = 5;

/**
 * The four 16-bit bands a hash is indexed under. Two hashes within 3 bits of
 * each other always share a band, so looking up 4 index entries per photo
 * finds near-duplicates without reading every listing.
 */
export function hashBands(hash: string): string[] {
  return [0, 1, 2, 3].map((i) => `${i}_${hash.slice(i * 4, i * 4 + 4)}`);
}

/** Flat or nearly flat images (blank walls, solid colours) hash alike; don't compare them. */
export function isDistinctiveHash(hash: string): boolean {
  let bits = 0;
  for (const ch of hash) bits += POPCOUNT[parseInt(ch, 16)];
  return bits >= 6 && bits <= 58;
}

export type PhotoHashMatch = { hash: string; propertyId: string; landlordId: string };

/**
 * Photos that match another landlord's listing go to review: reused or
 * scraped photos are the commonest sign of a fake listing. A landlord
 * reusing their own photos (similar rooms in one building) is fine.
 */
export function checkDuplicatePhotos(
  photos: { url: string; hash: string | null }[],
  candidates: PhotoHashMatch[],
  landlordId: string,
  propertyId: string,
): CheckResult {
  const label = 'Photos not used on another landlord\'s listing';
  const hashed = photos.filter((p) => p.hash);
  if (!hashed.length) return { id: 'duplicatePhotos', label, outcome: 'not_run', reason: "We couldn't read the photos to compare them." };
  const matches: { photo: number; propertyId: string; distance: number }[] = [];
  photos.forEach((photo, index) => {
    if (!photo.hash) return;
    for (const c of candidates) {
      if (c.landlordId === landlordId || c.propertyId === propertyId) continue;
      const distance = hammingDistance(photo.hash, c.hash);
      if (distance <= DUPLICATE_PHOTO_DISTANCE) {
        matches.push({ photo: index + 1, propertyId: c.propertyId, distance });
        break;
      }
    }
  });
  if (!matches.length) return { id: 'duplicatePhotos', label, outcome: 'pass', reason: '', detail: { compared: hashed.length } };
  const which = [...new Set(matches.map((m) => m.photo))];
  return {
    id: 'duplicatePhotos',
    label,
    outcome: 'review',
    reason: `Photo${which.length === 1 ? '' : 's'} ${which.join(', ')} ${which.length === 1 ? 'is' : 'are'} already on another landlord's listing. Use photos you took of this home.`,
    detail: { matches },
  };
}

/**
 * The automatic check's verdict on one photo or video frame (same shape as
 * /api/moderate-image). `stock`: it looked like a stock photo, an advert or a
 * screenshot, or had a watermark (such images are also IRRELEVANT).
 */
export type PhotoReview = { safety: 'SAFE' | 'UNSAFE'; context: 'RELEVANT' | 'IRRELEVANT'; reason?: string; stock?: boolean };

/**
 * The automatic check ran but couldn't give an answer (it declined, or its
 * answer was unusable twice): a person looks instead.
 */
export const UNDECIDED = 'undecided';
export type ReviewState<T> = T | null | typeof UNDECIDED;

const list = (numbers: number[]) => (numbers.length === 1 ? `${numbers[0]}` : `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`);

/**
 * Turns per-photo reviews into the photo check. `reviews` is null when the
 * review couldn't run (no API key, rate limit, outage): that is recorded as
 * `not_run`, never as a pass, and doesn't hold the listing back.
 * `UNDECIDED` sends the listing to a person.
 */
export function checkPhotoReviews(reviews: ReviewState<(PhotoReview | null)[]>, notRunReason = 'Photo review is not set up yet.'): CheckResult {
  const label = 'Photos safe and relevant';
  if (reviews === UNDECIDED) {
    return {
      id: 'photos',
      label,
      outcome: 'review',
      reason: "The automatic photo check couldn't decide, so a person will look at the photos.",
      detail: { undecided: true },
    };
  }
  if (!reviews || reviews.every((r) => r === null)) {
    return { id: 'photos', label, outcome: 'not_run', reason: `${notRunReason} Photos were not checked automatically.` };
  }
  const unsafe = reviews.flatMap((r, i) => (r?.safety === 'UNSAFE' ? [i + 1] : []));
  const stock = reviews.flatMap((r, i) => (r && r.safety !== 'UNSAFE' && r.stock ? [i + 1] : []));
  const irrelevant = reviews.flatMap((r, i) => (r && r.safety !== 'UNSAFE' && !r.stock && r.context === 'IRRELEVANT' ? [i + 1] : []));
  const missing = reviews.flatMap((r, i) => (r === null ? [i + 1] : []));
  const detail = { reviews, missing };
  if (unsafe.length) {
    return {
      id: 'photos',
      label,
      outcome: 'fail',
      reason: `Photo${unsafe.length === 1 ? '' : 's'} ${list(unsafe)} ${unsafe.length === 1 ? "isn't" : "aren't"} allowed on Lodger (unsafe or personal content). Remove ${unsafe.length === 1 ? 'it' : 'them'}.`,
      detail,
    };
  }
  if (irrelevant.length || stock.length) {
    const reasons: string[] = [];
    if (irrelevant.length) {
      reasons.push(
        `Photo${irrelevant.length === 1 ? '' : 's'} ${list(irrelevant)} ${irrelevant.length === 1 ? "doesn't" : "don't"} look like ${irrelevant.length === 1 ? 'a photo' : 'photos'} of the home. Use photos of the rooms, bathroom, kitchen and building.`,
      );
    }
    if (stock.length) {
      reasons.push(
        `Photo${stock.length === 1 ? '' : 's'} ${list(stock)} ${stock.length === 1 ? 'looks' : 'look'} like a stock photo, an advert or a screenshot, or ${stock.length === 1 ? 'has' : 'have'} a watermark. Use photos you took of this home.`,
      );
    }
    return { id: 'photos', label, outcome: 'review', reason: reasons.join(' '), detail };
  }
  return { id: 'photos', label, outcome: 'pass', reason: '', detail };
}
