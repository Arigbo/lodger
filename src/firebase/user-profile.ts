'use client';

import { deleteField, doc, writeBatch, type Firestore } from 'firebase/firestore';
import { PRIVATE_COLLECTION, PRIVATE_DOC_ID, splitProfileFields } from '@/lib/user-fields';
import type { OwnUserProfile } from '@/types';

/** The public profile, readable by any signed-in user. */
export function userProfileRef(firestore: Firestore, uid: string) {
  return doc(firestore, 'users', uid);
}

/** The owner-only private details (email, phone, legal name, payouts, bookmarks). */
export function privateDetailsRef(firestore: Firestore, uid: string) {
  return doc(firestore, 'users', uid, PRIVATE_COLLECTION, PRIVATE_DOC_ID);
}

type ProfileWrite = Partial<{ [K in keyof OwnUserProfile]: OwnUserProfile[K] | null }>;

/**
 * Creates a new user's profile: public fields on `users/{uid}`, private ones
 * in `users/{uid}/private/details`, in one atomic write.
 */
export async function createOwnProfile(firestore: Firestore, uid: string, data: ProfileWrite) {
  const { publicData, privateData } = splitProfileFields(data);
  const batch = writeBatch(firestore);
  batch.set(userProfileRef(firestore, uid), publicData);
  batch.set(privateDetailsRef(firestore, uid), privateData);
  await batch.commit();
}

/**
 * Saves the signed-in user's own profile edits, sending each field to the
 * public profile or the private details. A private field still on the public
 * profile from an older version of the app is removed from it as it is saved.
 */
export async function saveOwnProfile(firestore: Firestore, uid: string, data: ProfileWrite) {
  const { publicData, privateData } = splitProfileFields(data);
  const privateKeys = Object.keys(privateData);
  const publicUpdate: Record<string, unknown> = { ...publicData };
  for (const key of privateKeys) publicUpdate[key] = deleteField();

  const batch = writeBatch(firestore);
  if (privateKeys.length > 0) batch.set(privateDetailsRef(firestore, uid), privateData, { merge: true });
  if (Object.keys(publicUpdate).length > 0) batch.set(userProfileRef(firestore, uid), publicUpdate, { merge: true });
  await batch.commit();
}

/**
 * Adds or removes a saved property for the signed-in user. Writes the whole
 * list, so bookmarks still on the public profile from older versions of the
 * app move to the private details with it.
 */
export async function setPropertyBookmarked(
  firestore: Firestore,
  profile: Pick<OwnUserProfile, 'id' | 'bookmarkedPropertyIds'>,
  propertyId: string,
  bookmarked: boolean,
) {
  const current = profile.bookmarkedPropertyIds ?? [];
  const next = bookmarked
    ? [...new Set([...current, propertyId])]
    : current.filter((id) => id !== propertyId);
  await saveOwnProfile(firestore, profile.id, { bookmarkedPropertyIds: next });
}
