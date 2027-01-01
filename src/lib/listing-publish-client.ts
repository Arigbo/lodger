'use client';

import { getAuth, reload } from 'firebase/auth';
import { apiPost, ApiRequestError } from '@/lib/api-client';
import type { CheckOutcome, ModerationStatus } from '@/lib/listing-moderation';

/** What POST /api/properties/publish returns. */
export type PublishResult = {
  id: string;
  moderationStatus: ModerationStatus;
  reasons: string[];
  checks: { id: string; label: string; outcome: CheckOutcome; reason: string }[];
  /** False when the edit didn't touch anything the checks look at. */
  checked: boolean;
  alreadyPublished?: boolean;
};

export type PublishRequest =
  | { draftId: string }
  | { propertyId: string; changes: Record<string, unknown>; resubmit?: boolean };

/** The server refused because the email address isn't verified yet. */
export const isEmailNotVerifiedError = (error: unknown) => error instanceof ApiRequestError && error.code === 'auth/email-not-verified';

/**
 * Sends a listing (or changes to one) through the publish gate. If the
 * landlord verified their email in another tab, the ID token still says
 * "unverified" until it is refreshed, so refresh it first.
 */
export async function publishListing(request: PublishRequest): Promise<PublishResult> {
  const user = getAuth().currentUser;
  if (user && !user.emailVerified) {
    await reload(user).catch(() => undefined);
    if (user.emailVerified) await user.getIdToken(true);
  }
  return apiPost<PublishResult>('/api/properties/publish', request);
}
