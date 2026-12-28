import type { RentalApplication } from '@/types';

/**
 * Who may see whose contact details (email, phone, legal name).
 *
 * A rental application is the link, because only the student can create one
 * and its parties can't be changed afterwards (see firestore.rules):
 * - a landlord sees the details of every student who applied to them;
 * - a student sees the landlord's details once the application is approved.
 * Admins see everyone's. Leases, payments and tenancies all start from an
 * application, so this covers them.
 */

export const MAX_CONTACT_IDS = 50;

/** Statuses after which the student may see the landlord's details. */
export const APPROVED_APPLICATION_STATUSES: readonly string[] = ['approved', 'accepted'];

type ApplicationLink = Pick<RentalApplication, 'tenantId' | 'landlordId'> & { status?: string };

/** The user whose contact details this application lets `callerUid` see, if any. */
export function contactUnlockedBy(callerUid: string, application: ApplicationLink): string | null {
  if (!application.tenantId || !application.landlordId) return null;
  if (application.landlordId === callerUid) return application.tenantId;
  if (application.tenantId === callerUid && APPROVED_APPLICATION_STATUSES.includes(application.status ?? '')) {
    return application.landlordId;
  }
  return null;
}

/** Validates the ids sent to /api/users/contacts. Returns null if invalid. */
export function parseContactIds(value: unknown, callerUid: string): string[] | null {
  if (!Array.isArray(value)) return null;
  if (!value.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 128 && !id.includes('/'))) {
    return null;
  }
  const ids = [...new Set(value as string[])].filter((id) => id !== callerUid);
  return ids.length <= MAX_CONTACT_IDS ? ids : null;
}
