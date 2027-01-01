import 'server-only';
import { getAdminDb } from '@/firebase/admin';
import { areaKeysForListing, MAX_ALERT_NOTIFICATIONS, selectAlertRecipients, type HomeAlert } from '@/lib/home-alerts';
import { isListingLive } from '@/lib/listing-moderation';
import type { Property } from '@/types';

/** Server-only record that a listing's alerts went out (no client rules: nobody else can read or write it). */
const SENT_COLLECTION = 'homeAlertSends';
/** Alerts read per lookup: keeps one publish to a few hundred reads at most. */
const QUERY_LIMIT = 500;

export type HomeAlertSendResult =
  | { sent: number }
  | { skipped: 'missing' | 'not-owner' | 'not-available' | 'not-live' | 'already-sent' };

function isAlreadyExists(error: unknown) {
  const code = (error as { code?: unknown })?.code;
  return code === 6 || code === 'already-exists';
}

/**
 * Tells students whose home alert matches a listing that has just been
 * published, with one in-app notification each. Runs once per listing: the
 * marker in `homeAlertSends` is created first (atomically), so publishing
 * again, editing, or two calls at once never notify anyone twice. The marker
 * isn't kept on the listing itself because its landlord can rewrite that
 * document.
 *
 * Only live listings alert anyone: a listing held for review sends its
 * alerts when a reviewer approves it. `callerUid` is the landlord when they
 * trigger it, or null when the server or a reviewer does.
 */
export async function sendHomeAlertsForListing(propertyId: string, callerUid: string | null): Promise<HomeAlertSendResult> {
  const db = getAdminDb();
  const snap = await db.collection('properties').doc(propertyId).get();
  if (!snap.exists) return { skipped: 'missing' };
  const property = { ...(snap.data() as Property), id: snap.id };
  if (callerUid !== null && property.landlordId !== callerUid) return { skipped: 'not-owner' };
  if (property.status !== 'available') return { skipped: 'not-available' };
  if (!isListingLive(property)) return { skipped: 'not-live' };

  const marker = db.collection(SENT_COLLECTION).doc(propertyId);
  try {
    await marker.create({ propertyId, landlordId: property.landlordId, startedAt: new Date().toISOString() });
  } catch (error) {
    if (isAlreadyExists(error)) return { skipped: 'already-sent' };
    throw error;
  }

  try {
    const alerts = db.collection('homeAlerts').where('active', '==', true);
    const school = property.location?.school?.trim();
    const areaKeys = areaKeysForListing(property);
    const [bySchool, byArea] = await Promise.all([
      school ? alerts.where('school', '==', school).limit(QUERY_LIMIT).get() : null,
      areaKeys.length ? alerts.where('city', 'in', areaKeys).limit(QUERY_LIMIT).get() : null,
    ]);
    const found = new Map<string, HomeAlert>();
    for (const doc of [...(bySchool?.docs ?? []), ...(byArea?.docs ?? [])]) {
      found.set(doc.id, { ...(doc.data() as HomeAlert), id: doc.id });
    }

    const recipients = selectAlertRecipients([...found.values()], property, MAX_ALERT_NOTIFICATIONS);
    const createdAt = new Date().toISOString();
    const place = school || property.location?.city || 'your area';
    // At most 200 notifications plus the marker: well inside one 500-write batch.
    const batch = db.batch();
    for (const userId of recipients) {
      batch.set(db.collection('notifications').doc(), {
        userId,
        title: 'New home for your alert',
        message: `"${property.title}" was just listed near ${place}. Have a look before it goes.`,
        type: 'info',
        read: false,
        createdAt,
        link: `/properties/${property.id}`,
        propertyId: property.id,
      });
    }
    batch.set(marker, { sentAt: createdAt, notified: recipients.length, matchedAlerts: found.size }, { merge: true });
    await batch.commit();
    return { sent: recipients.length };
  } catch (error) {
    // Nothing was sent: drop the marker so a later call can try again.
    await marker.delete().catch(() => undefined);
    throw error;
  }
}
