import 'server-only';
import { getAdminDb } from '@/firebase/admin';
import { mergeOwnProfile, PRIVATE_COLLECTION, PRIVATE_DOC_ID, PRIVATE_PROFILE_FIELDS } from '@/lib/user-fields';
import type { PrivateUserDetails } from '@/types';

/** Firestore's limit on document refs per getAll call is generous; keep batches modest. */
const BATCH = 100;

function pickPrivate(data: Record<string, unknown> | undefined): PrivateUserDetails {
  const out: Record<string, unknown> = {};
  for (const key of PRIVATE_PROFILE_FIELDS) {
    if (data?.[key] !== undefined) out[key] = data[key];
  }
  return out as PrivateUserDetails;
}

/**
 * Reads the private details of several users with the Admin SDK. Private
 * fields still on a not-yet-migrated public profile are used as a fallback.
 */
export async function getPrivateDetails(uids: string[]): Promise<Map<string, PrivateUserDetails>> {
  const db = getAdminDb();
  const result = new Map<string, PrivateUserDetails>();
  const unique = [...new Set(uids)];

  for (let i = 0; i < unique.length; i += BATCH) {
    const chunk = unique.slice(i, i + BATCH);
    const refs = chunk.flatMap((uid) => {
      const user = db.collection('users').doc(uid);
      return [user, user.collection(PRIVATE_COLLECTION).doc(PRIVATE_DOC_ID)];
    });
    const snaps = await db.getAll(...refs);
    chunk.forEach((uid, index) => {
      const publicSnap = snaps[index * 2];
      const privateSnap = snaps[index * 2 + 1];
      if (!publicSnap.exists && !privateSnap.exists) return;
      result.set(
        uid,
        mergeOwnProfile(pickPrivate(publicSnap.data()), privateSnap.data() as PrivateUserDetails | undefined),
      );
    });
  }

  return result;
}

/** Reads one user's private details (see {@link getPrivateDetails}). */
export async function getPrivateDetailsFor(uid: string): Promise<PrivateUserDetails | undefined> {
  return (await getPrivateDetails([uid])).get(uid);
}
