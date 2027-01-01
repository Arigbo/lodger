import 'server-only';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/firebase/admin';
import { decideModeration, type Decision } from '@/lib/listing-checks/decision';
import { checkLocation } from '@/lib/listing-checks/location';
import {
  checkDuplicatePhotos,
  checkPhotoReviews,
  dHash,
  DHASH_HEIGHT,
  DHASH_WIDTH,
  hashBands,
  isDistinctiveHash,
  type PhotoHashMatch,
  type PhotoReview,
} from '@/lib/listing-checks/photos';
import { checkPrice } from '@/lib/listing-checks/price';
import { checkContactLeaks, checkDuplicateText, checkScamWording, hashText, listingText, textFingerprint } from '@/lib/listing-checks/text';
import { checkBurst, checkTrust, type TrustTier } from '@/lib/listing-checks/trust';
import type { CheckResult, ListingVerification, ModerationStatus } from '@/lib/listing-moderation';
import { downloadImage, geminiApiKey, reviewListingPhotos, stripMetadata } from '@/lib/server/image-moderation';
import type { Property } from '@/types';

/**
 * The publish gate's checks (docs/listing-verification.md §2): runs every
 * automated check on a listing, decides live / in_review / rejected, and
 * records the run in `listingChecks/{id}` (server and admins only).
 *
 * Index collections, written and read only here with the Admin SDK (no
 * client rules, so clients can't read or write them):
 * - `listingPhotoIndex/{band}_{hex}`: photo perceptual hashes by 16-bit band
 *   ({ entries: [{ h, p, l }] }: hash, property id, landlord id);
 * - `listingTextIndex/{fingerprint}`: description fingerprints
 *   ({ entries: [{ p, l }] }).
 */

export const LISTING_CHECKS = 'listingChecks';
const PHOTO_INDEX = 'listingPhotoIndex';
const TEXT_INDEX = 'listingTextIndex';
/** Photos reviewed per publish: every photo a listing can have. */
const MAX_REVIEWED_PHOTOS = 20;
/** Long side of the copy sent to Gemini: enough to judge a room, small enough for one request. */
const REVIEW_IMAGE_SIZE = 640;

/** What the gate remembers about each photo, so edits don't re-check unchanged ones. */
type PhotoRecord = { url: string; hash: string | null; review: PhotoReview | null };

export type GateInput = {
  propertyId: string;
  landlordId: string;
  listing: Pick<Property, 'title' | 'description' | 'rules' | 'price' | 'currency' | 'rentPeriod' | 'location' | 'images'>;
  tier: TrustTier;
  /** Only new listings count towards the burst check. */
  burstCount?: number | null;
  prior?: { status?: ModerationStatus | null; decidedBy?: 'checks' | 'admin' | null } | null;
};

export type GateResult = {
  decision: Decision;
  checks: CheckResult[];
  verification: ListingVerification;
  /** Writes that index this listing for future duplicate checks; commit with the listing. */
  commitRecords: () => Promise<void>;
};

const photoKey = (url: string) => hashText(url);

/** Strips `undefined` (Firestore rejects it) and class instances. */
const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

async function hashImage(buffer: Buffer): Promise<string | null> {
  try {
    const sharp = (await import('sharp')).default;
    const pixels = await sharp(buffer).grayscale().resize(DHASH_WIDTH, DHASH_HEIGHT, { fit: 'fill' }).raw().toBuffer();
    return dHash(pixels);
  } catch (error) {
    console.error('Photo hashing failed:', error);
    return null;
  }
}

/** Downloads, hashes and (if Gemini is configured) reviews the photos not seen before. */
async function inspectPhotos(urls: string[], cached: Record<string, PhotoRecord>) {
  const apiKey = geminiApiKey();
  const records = new Map<string, PhotoRecord>();
  const toReview: { url: string; image: Buffer }[] = [];

  await Promise.all(
    urls.map(async (url) => {
      const known = cached[photoKey(url)];
      // Reuse a photo's hash, and its review if it had one (or if there is no key to review it now).
      if (known && known.url === url && known.hash && (known.review || !apiKey)) {
        records.set(url, known);
        return;
      }
      try {
        const buffer = await downloadImage(url);
        const hash = await hashImage(buffer);
        records.set(url, { url, hash, review: null });
        if (apiKey) toReview.push({ url, image: await stripMetadata(buffer, REVIEW_IMAGE_SIZE) });
      } catch (error) {
        console.warn(`Publish gate: could not read photo ${url}:`, (error as Error).message);
        records.set(url, { url, hash: null, review: null });
      }
    }),
  );

  let reviewError: string | null = apiKey ? null : 'No Gemini API key is configured on the server, so photo review is off.';
  if (apiKey && toReview.length) {
    try {
      const reviews = await reviewListingPhotos(apiKey, toReview.map((p) => p.image));
      toReview.forEach(({ url }, i) => records.set(url, { ...records.get(url)!, review: reviews[i] }));
    } catch (error) {
      const message = (error as Error).message || '';
      console.error('Publish gate: Gemini photo review failed:', message);
      reviewError = message.includes('quota') ? 'The photo review quota is used up for now.' : 'The photo review service failed.';
    }
  }
  return { records, reviewError, reviewed: !!apiKey };
}

async function findPhotoCandidates(hashes: string[]): Promise<PhotoHashMatch[]> {
  const db = getAdminDb();
  const bands = [...new Set(hashes.filter(isDistinctiveHash).flatMap(hashBands))];
  if (!bands.length) return [];
  const snaps = await db.getAll(...bands.map((b) => db.collection(PHOTO_INDEX).doc(b)));
  const out: PhotoHashMatch[] = [];
  for (const snap of snaps) {
    for (const e of (snap.get('entries') as { h: string; p: string; l: string }[] | undefined) ?? []) {
      out.push({ hash: e.h, propertyId: e.p, landlordId: e.l });
    }
  }
  return out;
}

async function findTextMatches(fingerprint: string | null) {
  if (!fingerprint) return [];
  const snap = await getAdminDb().collection(TEXT_INDEX).doc(fingerprint).get();
  return ((snap.get('entries') as { p: string; l: string }[] | undefined) ?? []).map((e) => ({ propertyId: e.p, landlordId: e.l }));
}

/** Drops index entries whose listing has since been deleted (one read per matched listing, rarely any). */
async function keepExisting<T extends { propertyId: string }>(items: T[]): Promise<T[]> {
  const ids = [...new Set(items.map((i) => i.propertyId))].slice(0, 30);
  if (!ids.length) return [];
  const db = getAdminDb();
  const snaps = await db.getAll(...ids.map((id) => db.collection('properties').doc(id)));
  const alive = new Set(snaps.filter((s) => s.exists).map((s) => s.id));
  return items.filter((i) => alive.has(i.propertyId));
}

/** Runs every check and decides. Writes nothing until `commitRecords` is called. */
export async function runListingGate(input: GateInput): Promise<GateResult> {
  const db = getAdminDb();
  const { propertyId, landlordId, listing } = input;
  const checksRef = db.collection(LISTING_CHECKS).doc(propertyId);
  const previous = await checksRef.get();
  const cachedPhotos = (previous.get('photos') as Record<string, PhotoRecord> | undefined) ?? {};

  const urls = (listing.images ?? []).slice(0, MAX_REVIEWED_PHOTOS);
  const { records, reviewError, reviewed } = await inspectPhotos(urls, cachedPhotos);
  const photos = urls.map((url) => records.get(url) ?? { url, hash: null, review: null });

  const text = listingText({ title: listing.title, description: listing.description, rules: listing.rules });
  const fingerprint = textFingerprint(listing.description);
  const hashes = photos.flatMap((p) => (p.hash ? [p.hash] : []));
  const [photoCandidates, textMatches] = await Promise.all([findPhotoCandidates(hashes), findTextMatches(fingerprint)]);

  let photoCheck = checkDuplicatePhotos(photos, photoCandidates, landlordId, propertyId);
  if (photoCheck.outcome === 'review') {
    // Confirm the matched listings still exist before holding this one.
    const matches = (photoCheck.detail?.matches as { photo: number; propertyId: string; distance: number }[]) ?? [];
    const alive = new Set((await keepExisting(matches)).map((m) => m.propertyId));
    photoCheck = checkDuplicatePhotos(photos, photoCandidates.filter((c) => alive.has(c.propertyId)), landlordId, propertyId);
  }
  let textCheck = checkDuplicateText(fingerprint, textMatches, landlordId, propertyId);
  if (textCheck.outcome === 'review') textCheck = checkDuplicateText(fingerprint, await keepExisting(textMatches), landlordId, propertyId);

  const reviews = reviewed && !reviewError ? photos.map((p) => p.review) : null;
  const checks: CheckResult[] = [
    checkPhotoReviews(reviews, reviewError ?? undefined),
    photoCheck,
    textCheck,
    checkPrice({ price: listing.price, currency: listing.currency, rentPeriod: listing.rentPeriod, location: listing.location }),
    checkLocation(listing.location ?? {}),
    checkContactLeaks(text),
    checkScamWording(text),
    ...(input.burstCount !== undefined ? [checkBurst(input.burstCount)] : []),
    checkTrust(input.tier),
  ];
  const decision = decideModeration(checks, input.prior);
  const now = new Date().toISOString();
  const photoReviewRan = checks[0].outcome !== 'not_run';
  const verification: ListingVerification = {
    checkedAt: now,
    decidedBy: 'checks',
    decidedAt: now,
    reasons: decision.reasons,
    photoCheck: photoReviewRan ? 'run' : 'not_run',
    checks: checks.map(({ id, label, outcome, reason }) => ({ id, label, outcome, reason })),
  };

  const commitRecords = async () => {
    const batch = db.batch();
    const photoCache: Record<string, PhotoRecord> = {};
    for (const p of photos) photoCache[photoKey(p.url)] = p;
    const run = plain({ at: now, status: decision.status, reasons: decision.reasons, checks, tier: input.tier });
    batch.set(checksRef, {
      propertyId,
      landlordId,
      status: decision.status,
      decidedBy: 'checks',
      checkedAt: now,
      reasons: decision.reasons,
      checks: run.checks,
      tier: input.tier,
      photoReview: photoReviewRan ? 'run' : 'not_run',
      photos: plain(photoCache),
      textFingerprint: fingerprint,
      reviewedBy: null,
      reviewedAt: null,
    });
    batch.set(checksRef.collection('runs').doc(), run);
    for (const hash of new Set(hashes.filter(isDistinctiveHash))) {
      for (const band of hashBands(hash)) {
        batch.set(db.collection(PHOTO_INDEX).doc(band), { entries: FieldValue.arrayUnion({ h: hash, p: propertyId, l: landlordId }) }, { merge: true });
      }
    }
    if (fingerprint) {
      batch.set(db.collection(TEXT_INDEX).doc(fingerprint), { entries: FieldValue.arrayUnion({ p: propertyId, l: landlordId }) }, { merge: true });
    }
    await batch.commit();
  };

  return { decision, checks, verification, commitRecords };
}

/** The parts of a check run a landlord may see (no reviewer detail). */
export function publicChecks(checks: CheckResult[]) {
  return checks.map(({ id, label, outcome, reason }) => ({ id, label, outcome, reason }));
}
