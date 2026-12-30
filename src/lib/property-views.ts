import { doc, increment, setDoc, type Firestore } from "firebase/firestore";

/**
 * Listing views, kept in propertyStats/{propertyId} = { views } so counting a
 * view never touches the listing itself. Each browser counts a listing at most
 * once a day, and the landlord's own visits don't count, so the number reads as
 * "visits", not page loads. It's a rough count: anyone can add a view.
 */
export const STATS_COLLECTION = "propertyStats";

const storageKey = (propertyId: string) => `lodger:viewed:${propertyId}`;

/** A view counts unless this browser already counted the listing today. */
export function shouldCountView(lastCounted: string | null, today: string): boolean {
  return lastCounted !== today;
}

export async function recordPropertyView(firestore: Firestore, propertyId: string, now = new Date()): Promise<void> {
  const today = now.toISOString().slice(0, 10);
  let last: string | null = null;
  try {
    last = window.localStorage.getItem(storageKey(propertyId));
  } catch {
    // Storage blocked (private mode): count it, at worst once per page load.
  }
  if (!shouldCountView(last, today)) return;
  try {
    window.localStorage.setItem(storageKey(propertyId), today);
  } catch {
    /* see above */
  }
  await setDoc(doc(firestore, STATS_COLLECTION, propertyId), { views: increment(1) }, { merge: true });
}

export function viewsText(views: number | undefined): string {
  const n = views ?? 0;
  return `${n.toLocaleString("en-NG")} view${n === 1 ? "" : "s"}`;
}
