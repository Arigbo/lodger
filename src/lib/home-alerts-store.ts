import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { buildHomeAlert, homeAlertId, type HomeAlert, type HomeAlertCriteria } from '@/lib/home-alerts';

export const HOME_ALERTS = 'homeAlerts';

/** A student never needs more than a handful; this keeps the list read small. */
const MAX_LISTED = 50;

export type SaveAlertResult = 'created' | 'already-on' | 'turned-on';

/**
 * Saves the alert for this search, once: the document ID comes from the
 * student and the search, so repeating it finds the same alert (one read)
 * instead of adding another.
 */
export async function saveHomeAlert(firestore: Firestore, userId: string, criteria: HomeAlertCriteria): Promise<SaveAlertResult> {
  const ref = doc(firestore, HOME_ALERTS, homeAlertId(userId, criteria));
  const existing = await getDoc(ref);
  if (existing.exists()) {
    if (existing.get('active') === true) return 'already-on';
    await updateDoc(ref, { active: true });
    return 'turned-on';
  }
  await setDoc(ref, buildHomeAlert(userId, criteria));
  return 'created';
}

/** The student's alerts, newest first. */
export async function listHomeAlerts(firestore: Firestore, userId: string): Promise<HomeAlert[]> {
  const snap = await getDocs(query(collection(firestore, HOME_ALERTS), where('userId', '==', userId), limit(MAX_LISTED)));
  return snap.docs
    .map((d) => ({ ...(d.data() as HomeAlert), id: d.id }))
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
}

export function setHomeAlertActive(firestore: Firestore, alertId: string, active: boolean) {
  return updateDoc(doc(firestore, HOME_ALERTS, alertId), { active });
}

export function deleteHomeAlert(firestore: Firestore, alertId: string) {
  return deleteDoc(doc(firestore, HOME_ALERTS, alertId));
}
