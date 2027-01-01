import { Eye } from 'lucide-react';
import { checkedMonth } from '@/components/properties/verified-landlord-badge';
import { cn } from '@/lib/utils';
import type { Property } from '@/types';

/**
 * "Visited by Lodger · <Month YYYY>". Shown ONLY on listings a Lodger admin
 * marked after someone from Lodger visited the home in person and saw it
 * matches the listing (the server-only `checkedAt` field). It says nothing
 * about the landlord's documents: that is the Verified landlord badge.
 */
export function CheckedBadge({ property, className }: { property: Pick<Property, 'checkedAt'>; className?: string }) {
  const month = checkedMonth(property.checkedAt);
  if (!month) return null;
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800', className)}
      title="Someone from Lodger visited this home and saw it matches the listing"
    >
      <Eye aria-hidden className="h-3.5 w-3.5 shrink-0" /> Visited by Lodger · {month}
    </span>
  );
}

/** One line on the listing page saying whether Lodger has visited the home. */
export function CheckStatusNote({ property }: { property: Pick<Property, 'checkedAt'> }) {
  const month = checkedMonth(property.checkedAt);
  if (month) {
    return (
      <p className="flex items-start gap-2 rounded-xl bg-sky-50 p-3 text-sm text-sky-900">
        <Eye aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Someone from Lodger visited this home in {month} and saw it matches this listing.</span>
      </p>
    );
  }
  return (
    <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
      Lodger hasn&apos;t visited this home yet. Visit it and meet the landlord before you pay.
    </p>
  );
}
