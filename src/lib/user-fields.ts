import type { PrivateUserDetails, UserProfile } from '@/types';

/**
 * Where each user field lives. Shared by the client, the server and the
 * migration script (`scripts/migrate-private-user-fields.mjs` keeps its own
 * copy of these lists, so update both together) and mirrored in
 * `firestore.rules`.
 */

/** Subcollection and document id of a user's private details: `users/{uid}/private/details`. */
export const PRIVATE_COLLECTION = 'private';
export const PRIVATE_DOC_ID = 'details';

/** Fields that belong in `users/{uid}/private/details`, never on the public profile. */
export const PRIVATE_PROFILE_FIELDS = [
  'email',
  'phone',
  'legalName',
  'stripeAccountId',
  'stripeDetailsSubmitted',
  'banned',
  'bookmarkedPropertyIds',
  'upheldReports',
  'paystackSubaccountCode',
  'payoutAccount',
  'referralSource',
  'referralDetail',
] as const satisfies readonly (keyof PrivateUserDetails)[];

/** Private fields only admins and the server may write. */
export const SERVER_ONLY_PRIVATE_FIELDS = [
  'banned',
  'stripeAccountId',
  'stripeDetailsSubmitted',
  'upheldReports',
  'paystackSubaccountCode',
  'payoutAccount',
] as const satisfies readonly (keyof PrivateUserDetails)[];

/** Public fields only admins and the server may write. */
export const SERVER_ONLY_PUBLIC_FIELDS = [
  'role',
  'acceptsCardPayments',
  'acceptsPaystack',
  'deleted',
  'deletedAt',
  'verifiedLandlord',
] as const satisfies readonly (keyof UserProfile)[];

export type PrivateProfileField = (typeof PRIVATE_PROFILE_FIELDS)[number];

const privateFieldSet: ReadonlySet<string> = new Set(PRIVATE_PROFILE_FIELDS);

export function isPrivateProfileField(key: string): key is PrivateProfileField {
  return privateFieldSet.has(key);
}

/**
 * Splits a profile update into the part that goes on the public profile and
 * the part that goes in the private details document.
 */
export function splitProfileFields<T extends Record<string, unknown>>(data: T) {
  const publicData: Record<string, unknown> = {};
  const privateData: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (isPrivateProfileField(key)) privateData[key] = value;
    else publicData[key] = value;
  }
  return { publicData, privateData };
}

/**
 * Merges a public profile with the owner's private details. Private values
 * win; any private field still on a not-yet-migrated public profile is used
 * only as a fallback.
 */
export function mergeOwnProfile<P extends object>(publicProfile: P, privateDetails: PrivateUserDetails | null | undefined) {
  const merged: Record<string, unknown> = { ...(publicProfile as Record<string, unknown>) };
  for (const [key, value] of Object.entries(privateDetails ?? {})) {
    if (value !== undefined) merged[key] = value;
  }
  return merged as P & PrivateUserDetails;
}
