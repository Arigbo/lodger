import type { CheckResult, ModerationStatus } from '@/lib/listing-moderation';

export type Decision = {
  status: ModerationStatus;
  /** What the landlord is told, in order (empty when live). */
  reasons: string[];
};

/**
 * The agreed rule (docs/listing-verification.md, Decisions 1): a person
 * reviews a listing only when a check flags it, not every first listing.
 *
 * - any check fails → rejected (the landlord must fix it);
 * - else any check asks for review → in_review;
 * - else, if a reviewer held or rejected this listing before, it goes back to
 *   a person rather than past them → in_review;
 * - else → live. Checks that didn't run are recorded but never hold a listing.
 */
export function decideModeration(
  checks: CheckResult[],
  prior?: { status?: ModerationStatus | null; decidedBy?: 'checks' | 'admin' | null } | null,
): Decision {
  const failed = checks.filter((c) => c.outcome === 'fail');
  if (failed.length) return { status: 'rejected', reasons: failed.map((c) => c.reason).filter(Boolean) };
  const flagged = checks.filter((c) => c.outcome === 'review');
  if (flagged.length) return { status: 'in_review', reasons: flagged.map((c) => c.reason).filter(Boolean) };
  if (prior?.decidedBy === 'admin' && (prior.status === 'in_review' || prior.status === 'rejected')) {
    return { status: 'in_review', reasons: ['A reviewer asked for changes to this listing, so they will check your update before it goes live.'] };
  }
  return { status: 'live', reasons: [] };
}
