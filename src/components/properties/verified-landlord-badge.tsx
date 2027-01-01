import Link from 'next/link';
import { BadgeCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

/** "March 2027", in UTC so the server and browser agree. */
export function checkedMonth(checkedAt: string | null | undefined): string | null {
  if (!checkedAt) return null;
  const date = new Date(checkedAt);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/**
 * "Verified landlord · checked <Month YYYY>". Shown ONLY when an admin has
 * checked the landlord's ownership or authority document (the server-only
 * `verifiedLandlord` / `landlordVerifiedAt` fields): the honest-claims rule.
 * Links to /verified-landlords, which says exactly what was checked.
 */
export function VerifiedLandlordBadge({ checkedAt, className, asLink = true }: { checkedAt?: string | null; className?: string; asLink?: boolean }) {
  const month = checkedMonth(checkedAt);
  if (!month) return null;
  const content = (
    <>
      <BadgeCheck aria-hidden className="h-3.5 w-3.5 shrink-0" /> Verified landlord · checked {month}
    </>
  );
  const classes = cn('inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800', className);
  return asLink ? (
    <Link href="/verified-landlords" className={cn(classes, 'hover:underline')} title="What we checked">
      {content}
    </Link>
  ) : (
    <span className={classes} title="The landlord's ownership or authority was checked by Lodger">
      {content}
    </span>
  );
}
