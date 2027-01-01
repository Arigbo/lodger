/**
 * Whether a listing can be shown to students, and what its landlord is told
 * about it. Shared by the client, the server and lodger-admin's copy of these
 * names (keep `ModerationStatus` in sync). See docs/listing-verification.md.
 *
 * - `live`: passed the publish checks (or a reviewer approved it); public.
 * - `in_review`: a check flagged it, or a report was upheld; hidden until a
 *   person looks (usually within 24 hours).
 * - `rejected`: a check failed or a reviewer rejected it; hidden until the
 *   landlord fixes it and saves again.
 *
 * Listings published before the publish gate existed have no
 * `moderationStatus`: they count as live.
 */
export type ModerationStatus = 'live' | 'in_review' | 'rejected';

export const MODERATION_STATUSES: readonly ModerationStatus[] = ['live', 'in_review', 'rejected'];

/** The result of one automated check. `not_run` is recorded, never hidden (e.g. no media check API key). */
export type CheckOutcome = 'pass' | 'review' | 'fail' | 'not_run';

export type CheckId = 'photos' | 'video' | 'duplicatePhotos' | 'duplicateText' | 'price' | 'location' | 'contact' | 'scam' | 'burst' | 'trust';

export type CheckResult = {
  id: CheckId;
  /** Short name of the check, e.g. "Photos safe and relevant". */
  label: string;
  outcome: CheckOutcome;
  /** Plain words the landlord can act on. Empty when the check passed. */
  reason: string;
  /** Extra facts for the reviewer only (kept in listingChecks, never on the listing). */
  detail?: Record<string, unknown>;
};

/**
 * The server-only record on `properties/{id}.verification`: the outcome of the
 * last publish gate run or review. Landlords can read it (to see why a listing
 * is held) but only the server and admins can write it (firestore.rules).
 */
export type ListingVerification = {
  /** When the automated checks last ran (ISO). */
  checkedAt: string;
  /** Who made the current decision: the automated checks or a reviewer. */
  decidedBy: 'checks' | 'admin';
  decidedAt: string;
  /** Reasons the listing is held or rejected, in words for the landlord. */
  reasons: string[];
  /** Whether the photo safety check ran (no media check API key → `not_run`, visibly). */
  photoCheck: 'run' | 'not_run';
  /** Whether the video check ran; absent when the listing has no videos. */
  videoCheck?: 'run' | 'not_run';
  /** Outcome per check, for the landlord's listing page. */
  checks?: { id: CheckId; label: string; outcome: CheckOutcome; reason: string }[];
};

type Moderated = { moderationStatus?: ModerationStatus | null };

/** A listing's status, treating listings from before the publish gate as live. */
export function moderationStatusOf(property: Moderated | null | undefined): ModerationStatus {
  const status = property?.moderationStatus;
  return status === 'in_review' || status === 'rejected' ? status : 'live';
}

/** True if students may see the listing (public pages, search, alerts, sitemap). */
export function isListingLive(property: Moderated | null | undefined): boolean {
  return moderationStatusOf(property) === 'live';
}

/** Fields of a listing only the server (Admin SDK) and admins may write. Mirrored in firestore.rules. */
export const LISTING_SERVER_FIELDS = ['moderationStatus', 'verification', 'landlordVerifiedAt'] as const;

/**
 * Fields whose change sends a live listing back through the publish gate
 * (POST /api/properties/publish). Landlords can't write them directly.
 * Mirrored in firestore.rules.
 */
export const LISTING_GATED_FIELDS = ['price', 'currency', 'rentPeriod', 'location', 'images', 'videos', 'title', 'description', 'rules', 'landlordId', 'createdAt'] as const;

/**
 * Payment terms the server prices card payments from. Like the gated fields,
 * landlords save them only through the publish route (which keeps them
 * consistent with the rent period), but changing them alone doesn't re-run
 * the checks. Mirrored in firestore.rules.
 */
export const LISTING_PAYMENT_TERMS_FIELDS = ['monthlyInstalments'] as const;

/** What the landlord sees about a held listing. */
export function moderationMessage(property: Moderated & { verification?: Partial<ListingVerification> | null }): {
  title: string;
  description: string;
} | null {
  const status = moderationStatusOf(property);
  const reasons = property.verification?.reasons?.filter(Boolean) ?? [];
  if (status === 'in_review') {
    return {
      title: 'In review, usually within 24 hours',
      description: reasons.length
        ? `Students can't see this listing until a person checks it: ${reasons.join(' ')}`
        : "Students can't see this listing until a person checks it. You'll get a notification when it's done.",
    };
  }
  if (status === 'rejected') {
    return {
      title: `Rejected: ${reasons[0] ?? 'it did not pass our listing checks'}`,
      description: `${reasons.slice(1).join(' ')}${reasons.length > 1 ? ' ' : ''}Fix it and save the listing again to resubmit it.`.trim(),
    };
  }
  return null;
}
