import 'server-only';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/firebase/admin';
import { decideModeration, type Decision } from '@/lib/listing-checks/decision';
import { checkLocation } from '@/lib/listing-checks/location';
import { mediaImageLabel } from '@/lib/listing-checks/media-review';
import {
  checkDuplicatePhotos,
  checkPhotoReviews,
  dHash,
  DHASH_HEIGHT,
  DHASH_WIDTH,
  hashBands,
  isDistinctiveHash,
  UNDECIDED,
  type PhotoHashMatch,
  type PhotoReview,
  type ReviewState,
} from '@/lib/listing-checks/photos';
import { checkPrice } from '@/lib/listing-checks/price';
import { checkContactLeaks, checkDuplicateText, checkScamWording, hashText, listingText, textFingerprint } from '@/lib/listing-checks/text';
import { checkBurst, checkTrust, type TrustTier } from '@/lib/listing-checks/trust';
import { checkVideoReviews, type VideoReview } from '@/lib/listing-checks/videos';
import type { CheckResult, ListingVerification, ModerationStatus } from '@/lib/listing-moderation';
import { MAX_LISTING_PHOTOS, MAX_LISTING_VIDEOS } from '@/lib/listing-photos';
import { REVIEW_IMAGE_SIZE, reviewImageUrl, VIDEO_FRAME_OFFSETS, videoFrameUrls } from '@/lib/media/cloudinary-urls';
import { downloadImage, mediaCheckConfigured, reviewMedia, stripMetadata, type MediaImage } from '@/lib/server/image-moderation';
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
/** Photos and videos reviewed per publish: every one a listing can have. */
const MAX_REVIEWED_PHOTOS = MAX_LISTING_PHOTOS;
const MAX_REVIEWED_VIDEOS = MAX_LISTING_VIDEOS;

/** What the gate remembers about each photo and video, so edits don't re-check unchanged ones. */
type PhotoRecord = { url: string; hash: string | null; review: PhotoReview | null };
type VideoRecord = VideoReview;

export type GateInput = {
  propertyId: string;
  landlordId: string;
  listing: Pick<Property, 'title' | 'description' | 'rules' | 'price' | 'currency' | 'rentPeriod' | 'location' | 'images' | 'videos'>;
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

/** Our Cloudinary cloud, so the check only builds URLs for our own media. */
const cloudName = () => process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || null;

/**
 * Fetches a Cloudinary copy (a downsized photo or a video frame) before the
 * media check is pointed at it: Cloudinary makes it on first request, so this
 * warms its cache and tells us it exists (a frame of a video that is still
 * processing, or a blocked transformation, fails here instead of failing the
 * whole check).
 */
async function reachable(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12_000) });
    const ok = response.ok && (response.headers.get('content-type') ?? '').startsWith('image/');
    await response.arrayBuffer().catch(() => undefined);
    return ok;
  } catch {
    return false;
  }
}

type MediaSlot = { kind: 'photo'; url: string } | { kind: 'frame'; videoUrl: string; frame: number };

type InspectedMedia = {
  photos: Map<string, PhotoRecord>;
  videos: Map<string, VideoRecord>;
  /** Set when the media check didn't run for the photos / the videos (no key, rate limit, outage). */
  photosNotRun: string | null;
  videosNotRun: string | null;
  photosUndecided: boolean;
  videosUndecided: boolean;
};

/**
 * Downloads and hashes the photos not seen before, then (if the media check
 * is configured) reviews them and frames of the new videos in one request.
 */
async function inspectMedia(
  landlordId: string,
  urls: string[],
  videoUrls: string[],
  cachedPhotos: Record<string, PhotoRecord>,
  cachedVideos: Record<string, VideoRecord>,
): Promise<InspectedMedia> {
  const configured = mediaCheckConfigured();
  const cloud = cloudName();
  const photos = new Map<string, PhotoRecord>();
  const videos = new Map<string, VideoRecord>();
  const photosToReview: { url: string; image: MediaImage }[] = [];
  const videosToReview: { url: string; frames: (string | null)[] }[] = [];

  await Promise.all([
    ...urls.map(async (url) => {
      const known = cachedPhotos[photoKey(url)];
      // Reuse a photo's hash, and its review if it had one (or if there is no key to review it now).
      if (known && known.url === url && known.hash && (known.review || !configured)) {
        photos.set(url, known);
        return;
      }
      const copy = configured ? reviewImageUrl(url, landlordId, cloud) : null;
      try {
        const [buffer, copyReady] = await Promise.all([downloadImage(url), copy ? reachable(copy) : Promise.resolve(false)]);
        photos.set(url, { url, hash: await hashImage(buffer), review: null });
        if (!configured) return;
        // A downsized Cloudinary copy by URL; otherwise (older storage, or the copy failed) the bytes, resized and without EXIF.
        const image: MediaImage =
          copy && copyReady ? { kind: 'url', url: copy } : { kind: 'base64', data: (await stripMetadata(buffer, REVIEW_IMAGE_SIZE)).toString('base64') };
        photosToReview.push({ url, image });
      } catch (error) {
        console.warn(`Publish gate: could not read photo ${url}:`, (error as Error).message);
        photos.set(url, { url, hash: null, review: null });
      }
    }),
    ...videoUrls.map(async (url) => {
      const known = cachedVideos[photoKey(url)];
      if (known && known.url === url && known.frames.some(Boolean)) {
        videos.set(url, known);
        return;
      }
      if (!configured) return;
      const frames = videoFrameUrls(url, landlordId, cloud);
      if (!frames) {
        // Not a video in the landlord's own Cloudinary folder (e.g. older storage): can't take frames.
        videos.set(url, { url, frames: [] });
        return;
      }
      const ready = await Promise.all(frames.map(reachable));
      videosToReview.push({ url, frames: frames.map((f, i) => (ready[i] ? f : null)) });
      videos.set(url, { url, frames: frames.map(() => null) });
    }),
  ]);

  // Number the images in listing order: photos first, then each video's frames.
  photosToReview.sort((a, b) => urls.indexOf(a.url) - urls.indexOf(b.url));
  videosToReview.sort((a, b) => videoUrls.indexOf(a.url) - videoUrls.indexOf(b.url));
  const slots: MediaSlot[] = [];
  const images: { image: MediaImage; label: string }[] = [];
  for (const { url, image } of photosToReview) {
    slots.push({ kind: 'photo', url });
    images.push({ image, label: mediaImageLabel(images.length + 1, { kind: 'photo', photo: urls.indexOf(url) + 1 }) });
  }
  for (const { url, frames } of videosToReview) {
    frames.forEach((frame, i) => {
      if (!frame) return;
      slots.push({ kind: 'frame', videoUrl: url, frame: i });
      images.push({
        image: { kind: 'url', url: frame },
        label: mediaImageLabel(images.length + 1, { kind: 'frame', video: videoUrls.indexOf(url) + 1, offset: VIDEO_FRAME_OFFSETS[i] ?? '' }),
      });
    });
  }

  const inspected: InspectedMedia = { photos, videos, photosNotRun: null, videosNotRun: null, photosUndecided: false, videosUndecided: false };
  // Only what was sent is affected by a failed call: unchanged photos and videos keep their earlier reviews.
  const sentPhotos = photosToReview.length > 0 || !configured;
  const sentFrames = slots.some((s) => s.kind === 'frame') || !configured;
  if (!configured || images.length) {
    const result = await reviewMedia(images);
    if (result.status === 'not_run') {
      if (sentPhotos) inspected.photosNotRun = result.reason;
      if (sentFrames) inspected.videosNotRun = result.reason;
    } else if (result.status === 'undecided') {
      inspected.photosUndecided = sentPhotos;
      inspected.videosUndecided = sentFrames;
    } else {
      slots.forEach((slot, i) => {
        const review = result.reviews[i] ?? null;
        if (slot.kind === 'photo') photos.set(slot.url, { ...photos.get(slot.url)!, review });
        else videos.get(slot.videoUrl)!.frames[slot.frame] = review;
      });
    }
  }
  return inspected;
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
  const cachedVideos = (previous.get('videos') as Record<string, VideoRecord> | undefined) ?? {};

  const urls = (listing.images ?? []).slice(0, MAX_REVIEWED_PHOTOS);
  const videoUrls = [...new Set(listing.videos ?? [])].slice(0, MAX_REVIEWED_VIDEOS);
  const media = await inspectMedia(landlordId, urls, videoUrls, cachedPhotos, cachedVideos);
  const photos = urls.map((url) => media.photos.get(url) ?? { url, hash: null, review: null });
  const videos = videoUrls.map((url) => media.videos.get(url) ?? { url, frames: [] });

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

  const photoReviews: ReviewState<(PhotoReview | null)[]> = media.photosUndecided ? UNDECIDED : media.photosNotRun ? null : photos.map((p) => p.review);
  const videoReviews: ReviewState<VideoReview[]> = media.videosUndecided ? UNDECIDED : media.videosNotRun ? null : videos;
  const checks: CheckResult[] = [
    checkPhotoReviews(photoReviews, media.photosNotRun ?? undefined),
    // Listings without videos have no video check (nothing to check, and nothing to claim).
    ...(videoUrls.length ? [checkVideoReviews(videoReviews, media.videosNotRun ?? undefined)] : []),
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
  const photoReviewRan = checks.find((c) => c.id === 'photos')?.outcome !== 'not_run';
  const videoCheck = checks.find((c) => c.id === 'video');
  const videoReviewRan = videoCheck ? videoCheck.outcome !== 'not_run' : null;
  const verification: ListingVerification = {
    checkedAt: now,
    decidedBy: 'checks',
    decidedAt: now,
    reasons: decision.reasons,
    photoCheck: photoReviewRan ? 'run' : 'not_run',
    ...(videoReviewRan === null ? {} : { videoCheck: videoReviewRan ? ('run' as const) : ('not_run' as const) }),
    checks: checks.map(({ id, label, outcome, reason }) => ({ id, label, outcome, reason })),
  };

  const commitRecords = async () => {
    const batch = db.batch();
    const photoCache: Record<string, PhotoRecord> = {};
    for (const p of photos) photoCache[photoKey(p.url)] = p;
    const videoCache: Record<string, VideoRecord> = {};
    for (const v of videos) videoCache[photoKey(v.url)] = v;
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
      videoReview: videoReviewRan === null ? null : videoReviewRan ? 'run' : 'not_run',
      videos: plain(videoCache),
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
