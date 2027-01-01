'use client';

import { Clock, ShieldAlert } from 'lucide-react';
import { moderationMessage, moderationStatusOf, type ListingVerification, type ModerationStatus } from '@/lib/listing-moderation';
import { cn } from '@/lib/utils';

/** What a landlord sees on their own listing while it is held: "In review…" or "Rejected: <reason>…". */
export function ModerationBanner({
  property,
  className,
}: {
  property: { moderationStatus?: ModerationStatus | null; verification?: Partial<ListingVerification> | null };
  className?: string;
}) {
  const message = moderationMessage(property);
  if (!message) return null;
  const rejected = moderationStatusOf(property) === 'rejected';
  const Icon = rejected ? ShieldAlert : Clock;
  return (
    <div
      role="status"
      className={cn(
        'flex gap-3 rounded-2xl border p-4 text-sm',
        rejected ? 'border-red-200 bg-red-50/70 text-red-900' : 'border-sky-200 bg-sky-50/70 text-sky-900',
        className,
      )}
    >
      <Icon aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
      <div>
        <p className="font-semibold">{message.title}</p>
        {message.description && <p className="mt-1">{message.description}</p>}
        <p className="mt-1 text-xs opacity-80">Students can&apos;t see this listing {rejected ? 'until you fix it and save again' : 'until it is approved'}.</p>
      </div>
    </div>
  );
}

/** A small label for listing cards on the landlord's own pages. */
export function ModerationPill({ property, className }: { property: { moderationStatus?: ModerationStatus | null }; className?: string }) {
  const status = moderationStatusOf(property);
  if (status === 'live') return null;
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-xs font-semibold',
        status === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-sky-100 text-sky-800',
        className,
      )}
    >
      {status === 'rejected' ? 'Rejected' : 'In review'}
    </span>
  );
}
