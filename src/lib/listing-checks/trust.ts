import type { CheckResult } from '@/lib/listing-moderation';

/**
 * Trust tiers (docs/listing-verification.md §3) decide how many listings a
 * landlord may publish and whether everything they post is reviewed.
 */
export type TrustTier = 'new' | 'established' | 'verified' | 'restricted';

/** Accounts younger than this are "new" (lower limits). */
export const NEW_ACCOUNT_DAYS = 14;
/** Upheld reports that make an account "restricted" (everything reviewed). */
export const RESTRICTED_AFTER_UPHELD_REPORTS = 2;

export function trustTier({
  accountCreatedAt,
  now = new Date(),
  verifiedLandlord,
  upheldReports = 0,
}: {
  accountCreatedAt?: string | Date | null;
  now?: Date;
  verifiedLandlord?: boolean;
  upheldReports?: number;
}): TrustTier {
  if (upheldReports >= RESTRICTED_AFTER_UPHELD_REPORTS) return 'restricted';
  if (verifiedLandlord) return 'verified';
  const created = accountCreatedAt ? new Date(accountCreatedAt) : null;
  if (!created || Number.isNaN(created.getTime())) return 'new';
  return now.getTime() - created.getTime() >= NEW_ACCOUNT_DAYS * 86_400_000 ? 'established' : 'new';
}

/** New listings a landlord may publish per 24 hours, by tier (enforced with Redis). */
export const PUBLISH_LIMITS: Record<TrustTier, number> = { new: 3, established: 10, verified: 30, restricted: 2 };
/** Re-checked edits (price, address, photos, text) per hour. */
export const EDIT_LIMIT_PER_HOUR = 20;
/** New listings within BURST_WINDOW_MINUTES above this go to review. */
export const BURST_MAX = 2;
export const BURST_WINDOW_MINUTES = 10;

export function checkTrust(tier: TrustTier): CheckResult {
  return tier === 'restricted'
    ? {
        id: 'trust',
        label: 'Account in good standing',
        outcome: 'review',
        reason: 'Reports about earlier listings were upheld, so a person checks each listing from this account before it goes live.',
        detail: { tier },
      }
    : { id: 'trust', label: 'Account in good standing', outcome: 'pass', reason: '', detail: { tier } };
}

/** `count` is new listings in the burst window including this one; null when Redis isn't configured. */
export function checkBurst(count: number | null): CheckResult {
  const label = 'Normal publishing pace';
  if (count === null) return { id: 'burst', label, outcome: 'not_run', reason: 'Burst limits are not configured on this server.' };
  return count > BURST_MAX
    ? {
        id: 'burst',
        label,
        outcome: 'review',
        reason: `${count} listings in ${BURST_WINDOW_MINUTES} minutes is more than we usually see, so a person checks them first.`,
        detail: { count },
      }
    : { id: 'burst', label, outcome: 'pass', reason: '', detail: { count } };
}
