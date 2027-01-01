import { NextResponse } from 'next/server';
import * as z from 'zod';
import { getAdminAuth, getAdminDb } from '@/firebase/admin';
import { formSchema } from '@/app/landlord/properties/new/schemas';
import { editFormSchema } from '@/app/landlord/properties/[id]/edit/edit-schemas';
import { parseRules } from '@/app/landlord/properties/[id]/edit/edit-utils';
import { MIN_LISTING_PHOTOS } from '@/lib/listing-images';
import { draftPhotos, MAX_LISTING_PHOTOS, MAX_LISTING_VIDEOS, photoUrls, type DraftMedia } from '@/lib/listing-photos';
import { trustTier, type TrustTier } from '@/lib/listing-checks/trust';
import { moderationStatusOf, type ModerationStatus } from '@/lib/listing-moderation';
import { acceptsMonthlyInstalments } from '@/lib/rent';
import { ApiError, readJson, requireProfile, requireUser, withApiHandler } from '@/lib/server/api';
import { sendHomeAlertsForListing } from '@/lib/server/home-alerts';
import { ALLOWED_IMAGE_HOSTS } from '@/lib/server/image-moderation';
import { isDocId, revalidateListingPages } from '@/lib/server/listing-cache';
import { publicChecks, runListingGate } from '@/lib/server/listing-gate';
import { checkRateLimit, countRecentPublishes, listingEditRateLimit, publishRateLimits } from '@/lib/server/rate-limit';
import type { Property } from '@/types';

export const dynamic = 'force-dynamic';
/** Downloading, hashing and checking up to 20 photos and 5 videos can take a while. */
export const maxDuration = 60;

/**
 * The publish gate (docs/listing-verification.md). The only way a listing
 * reaches students: firestore.rules stop browsers creating listings or
 * changing their price, address, photos or text directly.
 *
 * Body, one of:
 * - `{ draftId }`: publish a saved draft (the listing wizard saves first);
 * - `{ propertyId, changes, resubmit? }`: save edits to a listing. Changes to
 *   the price, address, photos, videos, title, description or rules re-run the checks;
 *   other fields (including whether yearly rent may be paid in monthly
 *   instalments) are saved straight away. `resubmit: true` re-checks a
 *   rejected listing even without such changes.
 *
 * Response: `{ id, moderationStatus, reasons, checks, checked, alreadyPublished? }`.
 */

const EMAIL_NOT_VERIFIED =
  'Verify your email address before you publish: open the link we emailed you, then try again. Use "Resend verification email" if you can\'t find it.';

const editChangesSchema = editFormSchema.partial().extend({
  images: z.array(z.string().url()).max(MAX_LISTING_PHOTOS).optional(),
  videos: z.array(z.string().url()).max(MAX_LISTING_VIDEOS, `A listing can have up to ${MAX_LISTING_VIDEOS} videos.`).optional(),
});
type EditChanges = z.infer<typeof editChangesSchema>;

type Caller = { uid: string; tier: TrustTier; verifiedAt: string | null };

function firstIssues(error: z.ZodError): string {
  return error.issues.slice(0, 3).map((i) => i.message).join(' ');
}

/** Photos and videos must be stored in the landlord's own listing folder (no hotlinking other people's media). */
function isOwnListingMedia(url: string, uid: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && ALLOWED_IMAGE_HOSTS.has(parsed.hostname) && decodeURIComponent(parsed.pathname).includes(`properties/${uid}/`);
  } catch {
    return false;
  }
}

async function loadCaller(request: Request): Promise<Caller> {
  const decoded = await requireUser(request);
  if (!decoded.email_verified) throw new ApiError(403, EMAIL_NOT_VERIFIED, 'auth/email-not-verified');
  const { profile } = await requireProfile(decoded.uid, 'landlord');
  if (profile.banned) throw new ApiError(403, 'This account is suspended and cannot publish listings.');
  const authUser = await getAdminAuth().getUser(decoded.uid);
  const verifiedAt = profile.verifiedLandlord?.checkedAt ?? null;
  return {
    uid: decoded.uid,
    verifiedAt,
    tier: trustTier({ accountCreatedAt: authUser.metadata.creationTime, verifiedLandlord: !!verifiedAt, upheldReports: profile.upheldReports ?? 0 }),
  };
}

function existingResponse(id: string, data: FirebaseFirestore.DocumentData) {
  return NextResponse.json({
    id,
    moderationStatus: moderationStatusOf(data),
    reasons: data.verification?.reasons ?? [],
    checks: data.verification?.checks ?? [],
    checked: false,
    alreadyPublished: true,
  });
}

async function afterDecision(id: string, status: ModerationStatus) {
  revalidateListingPages(id);
  if (status !== 'live') return;
  // Alerts are extra: a failure must not fail the publish.
  try {
    const result = await sendHomeAlertsForListing(id, null);
    if ('sent' in result && result.sent > 0) console.info(`Home alerts: notified ${result.sent} student(s) about ${id}.`);
  } catch (error) {
    console.error('Home alerts failed:', error);
  }
}

async function publishDraft(caller: Caller, draftId: unknown) {
  if (!isDocId(draftId)) throw new ApiError(400, 'Invalid draft.');
  const db = getAdminDb();
  const propertyRef = db.collection('properties').doc(draftId);
  const [draftSnap, existing] = await Promise.all([db.collection('propertyDrafts').doc(draftId).get(), propertyRef.get()]);
  // A second click, or a retry after a dropped connection: the listing is already there.
  if (existing.exists) {
    if (existing.get('landlordId') !== caller.uid) throw new ApiError(404, 'This draft no longer exists.');
    return existingResponse(existing.id, existing.data()!);
  }
  if (!draftSnap.exists || draftSnap.get('landlordId') !== caller.uid) throw new ApiError(404, 'This draft no longer exists. It may have been published or deleted.');

  const parsed = formSchema.safeParse(draftSnap.get('values') ?? {});
  if (!parsed.success) throw new ApiError(400, `Some details need fixing: ${firstIssues(parsed.error)}`, 'listing/invalid');
  const values = parsed.data;
  const photos = draftPhotos(draftSnap.get('media') as DraftMedia | undefined).slice(0, MAX_LISTING_PHOTOS);
  if (photos.length < MIN_LISTING_PHOTOS) throw new ApiError(400, `Add at least ${MIN_LISTING_PHOTOS} photos so students can see the home.`, 'listing/photos');
  if (photos.some((p) => !isOwnListingMedia(p.url, caller.uid))) throw new ApiError(400, 'Upload the photos from this device; photos from other places can\'t be used.', 'listing/photos');

  const limiter = publishRateLimits?.[caller.tier] ?? null;
  const limit = await checkRateLimit(limiter, caller.uid);
  if (!limit.success) {
    throw new ApiError(
      429,
      caller.tier === 'new'
        ? 'New accounts can publish a few listings a day. Save this one as a draft and publish it tomorrow.'
        : "You've reached today's listing limit. Save this one as a draft and publish it tomorrow.",
      'listing/rate-limited',
    );
  }

  const video = (draftSnap.get('media') as DraftMedia | undefined)?.video;
  const now = new Date().toISOString();
  const listing: Omit<Property, 'moderationStatus' | 'verification'> = {
    id: draftId,
    landlordId: caller.uid,
    title: values.title.trim(),
    description: values.description || '',
    price: values.price,
    currency: values.currency,
    type: values.type,
    bedrooms: values.bedrooms,
    bathrooms: values.bathrooms,
    amenities: values.amenities,
    rules: parseRules(values.rules || ''),
    leaseTemplate: values.leaseTemplate,
    rentPeriod: values.rentPeriod,
    monthlyInstalments: acceptsMonthlyInstalments(values),
    cautionFee: Number(values.cautionFee) || null,
    leaseMonths: values.leaseMonths || 12,
    location: {
      address: values.address,
      city: values.city,
      state: values.state,
      country: values.country,
      zip: values.zip ?? '',
      school: values.school ?? '',
      lat: Number(values.lat) || null,
      lng: Number(values.lng) || null,
    },
    images: photoUrls(photos),
    videos: typeof video === 'string' && video && isOwnListingMedia(video, caller.uid) ? [video] : [],
    status: 'available',
    area: 0,
    createdAt: now,
    updatedAt: now,
    landlordVerifiedAt: caller.verifiedAt,
  };

  const gate = await runListingGate({
    propertyId: draftId,
    landlordId: caller.uid,
    listing,
    tier: caller.tier,
    burstCount: await countRecentPublishes(caller.uid),
  });
  try {
    await propertyRef.create({ ...listing, moderationStatus: gate.decision.status, verification: gate.verification });
  } catch (error) {
    const code = (error as { code?: unknown }).code;
    if (code === 6 || code === 'already-exists') {
      const again = await propertyRef.get();
      return existingResponse(again.id, again.data()!);
    }
    throw error;
  }
  await Promise.all([
    gate.commitRecords().catch((error) => console.error('Publish gate: recording the check run failed:', error)),
    db.collection('propertyDrafts').doc(draftId).delete().catch(() => undefined),
  ]);
  await afterDecision(draftId, gate.decision.status);
  return NextResponse.json({
    id: draftId,
    moderationStatus: gate.decision.status,
    reasons: gate.decision.reasons,
    checks: publicChecks(gate.checks),
    checked: true,
  });
}

/** The next version of a listing after `changes`, field by field as the editor saves them. */
function applyChanges(current: Property, changes: EditChanges): Partial<Property> {
  const next: Partial<Property> = {};
  const set = <K extends keyof Property>(key: K, value: Property[K] | undefined) => {
    if (value !== undefined) next[key] = value;
  };
  set('title', changes.title?.trim());
  set('description', changes.description);
  set('price', changes.price);
  set('currency', changes.currency);
  set('rentPeriod', changes.rentPeriod);
  // Monthly instalments only mean something on yearly rent: switching the
  // rent to monthly turns them off.
  const rentPeriod = changes.rentPeriod ?? current.rentPeriod;
  if (changes.monthlyInstalments !== undefined) {
    next.monthlyInstalments = acceptsMonthlyInstalments({ rentPeriod, monthlyInstalments: changes.monthlyInstalments });
  } else if (current.monthlyInstalments && !acceptsMonthlyInstalments({ ...current, rentPeriod })) {
    next.monthlyInstalments = false;
  }
  if (changes.cautionFee !== undefined) next.cautionFee = Number(changes.cautionFee) || null;
  if (changes.leaseMonths !== undefined) next.leaseMonths = changes.leaseMonths || 12;
  set('type', changes.type);
  set('bedrooms', changes.bedrooms);
  set('bathrooms', changes.bathrooms);
  set('area', changes.area);
  set('amenities', changes.amenities);
  if (changes.rules !== undefined) next.rules = parseRules(changes.rules || '');
  if (changes.leaseTemplate !== undefined) next.leaseTemplate = changes.leaseTemplate ?? '';
  const locationKeys = ['address', 'country', 'city', 'state', 'zip', 'school', 'lat', 'lng'] as const;
  if (locationKeys.some((k) => changes[k] !== undefined)) {
    const toNumberOrNull = (v: unknown) => (typeof v === 'number' ? v || null : v ? parseFloat(String(v)) || null : null);
    const loc = current.location ?? ({} as Property['location']);
    next.location = {
      address: changes.address ?? loc.address ?? '',
      country: changes.country ?? loc.country ?? '',
      city: changes.city ?? loc.city ?? '',
      state: changes.state ?? loc.state ?? '',
      zip: changes.zip ?? loc.zip ?? '',
      school: changes.school !== undefined ? changes.school || '' : loc.school ?? '',
      lat: changes.lat !== undefined ? toNumberOrNull(changes.lat) : loc.lat ?? null,
      lng: changes.lng !== undefined ? toNumberOrNull(changes.lng) : loc.lng ?? null,
    };
  }
  if (changes.images) next.images = [...new Set(changes.images)];
  if (changes.videos) next.videos = [...new Set(changes.videos)];
  return next;
}

/** Empty, missing and null mean the same thing here (older listings lack some fields). */
const normalise = (v: unknown) => (v === '' || v === undefined ? null : v);
const same = (a: unknown, b: unknown) => JSON.stringify(normalise(a)) === JSON.stringify(normalise(b));

/** True when the edit changes something students could be misled by, so the checks run again. */
function needsChecks(current: Property, next: Partial<Property>): boolean {
  for (const key of ['title', 'description', 'price', 'currency', 'rules'] as const) {
    if (key in next && !same(next[key], current[key])) return true;
  }
  // Listings without a rent period mean monthly.
  if (next.rentPeriod && next.rentPeriod !== (current.rentPeriod ?? 'month')) return true;
  if (next.location) {
    const before = current.location ?? {};
    for (const key of ['address', 'city', 'state', 'country', 'school', 'lat', 'lng'] as const) {
      if (!same(next.location[key], (before as Record<string, unknown>)[key])) return true;
    }
  }
  // Removing or reordering photos or videos can't add anything new; adding one can.
  if (next.images && next.images.some((url) => !(current.images ?? []).includes(url))) return true;
  if (next.videos && next.videos.some((url) => !(current.videos ?? []).includes(url))) return true;
  return false;
}

async function saveEdit(caller: Caller, propertyId: unknown, rawChanges: unknown, resubmit: boolean) {
  if (!isDocId(propertyId)) throw new ApiError(400, 'Invalid listing.');
  const parsedChanges = editChangesSchema.safeParse(rawChanges ?? {});
  if (!parsedChanges.success) throw new ApiError(400, `Some details need fixing: ${firstIssues(parsedChanges.error)}`, 'listing/invalid');
  const db = getAdminDb();
  const ref = db.collection('properties').doc(propertyId);
  const snap = await ref.get();
  if (!snap.exists || snap.get('landlordId') !== caller.uid) throw new ApiError(404, "We couldn't find this listing.");
  const current = { ...(snap.data() as Property), id: snap.id };
  const changes = parsedChanges.data;
  const next = applyChanges(current, changes);

  if (next.images) {
    const before = current.images ?? [];
    if (next.images.some((url) => !before.includes(url) && !isOwnListingMedia(url, caller.uid))) {
      throw new ApiError(400, "Upload the photos from this device; photos from other places can't be used.", 'listing/photos');
    }
    // Same rule as before the gate: keep at least 3 photos (older listings with fewer may only add).
    if (next.images.length < MIN_LISTING_PHOTOS && next.images.length < before.length) {
      throw new ApiError(400, `Listings need at least ${MIN_LISTING_PHOTOS} photos. Add another photo first, then remove this one.`, 'listing/photos');
    }
  }

  if (next.videos) {
    const before = current.videos ?? [];
    if (next.videos.some((url) => !before.includes(url) && !isOwnListingMedia(url, caller.uid))) {
      throw new ApiError(400, "Upload the video from this device; videos from other places can't be used.", 'listing/videos');
    }
  }

  const status = moderationStatusOf(current);
  const recheck = needsChecks(current, next) || (resubmit && status === 'rejected');
  const now = new Date().toISOString();
  if (!recheck) {
    if (Object.keys(next).length) await ref.update({ ...next, updatedAt: now });
    revalidateListingPages(propertyId);
    return NextResponse.json({
      id: propertyId,
      moderationStatus: status,
      reasons: current.verification?.reasons ?? [],
      checks: current.verification?.checks ?? [],
      checked: false,
    });
  }

  const limit = await checkRateLimit(listingEditRateLimit, caller.uid);
  if (!limit.success) throw new ApiError(429, "You've changed this listing many times in the last hour. Wait a little, then save again.", 'listing/rate-limited');

  const merged = { ...current, ...next };
  const gate = await runListingGate({
    propertyId,
    landlordId: caller.uid,
    listing: merged,
    tier: caller.tier,
    prior: { status: current.moderationStatus ?? null, decidedBy: current.verification?.decidedBy ?? null },
  });
  await ref.update({
    ...next,
    updatedAt: now,
    moderationStatus: gate.decision.status,
    verification: gate.verification,
    landlordVerifiedAt: caller.verifiedAt,
  });
  await gate.commitRecords().catch((error) => console.error('Publish gate: recording the check run failed:', error));
  await afterDecision(propertyId, gate.decision.status);
  return NextResponse.json({
    id: propertyId,
    moderationStatus: gate.decision.status,
    reasons: gate.decision.reasons,
    checks: publicChecks(gate.checks),
    checked: true,
  });
}

export const POST = withApiHandler(async (request: Request) => {
  const caller = await loadCaller(request);
  const body = await readJson<{ draftId?: unknown; propertyId?: unknown; changes?: unknown; resubmit?: unknown }>(request);
  if (body.draftId !== undefined) return publishDraft(caller, body.draftId);
  if (body.propertyId !== undefined) return saveEdit(caller, body.propertyId, body.changes, body.resubmit === true);
  throw new ApiError(400, 'Send a draftId to publish, or a propertyId and changes to save.');
});
