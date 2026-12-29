import { ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { Property } from '@/types';

/** Shown only on listings a Lodger admin has checked in person. */
export function CheckedBadge({ property, className }: { property: Pick<Property, 'checkedAt'>; className?: string }) {
  if (!property.checkedAt) return null;
  return (
    <Badge
      className={cn('gap-1 border-none bg-emerald-600 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-600', className)}
      title="A Lodger team member visited this home and checked the landlord's ID and ownership papers."
    >
      <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
      Checked
    </Badge>
  );
}

/** One line on the listing page saying whether Lodger has checked the home. */
export function CheckStatusNote({ property }: { property: Pick<Property, 'checkedAt'> }) {
  if (property.checkedAt) {
    const date = new Date(property.checkedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    return (
      <p className="flex items-start gap-2 rounded-2xl bg-emerald-500/10 p-4 text-sm font-medium text-emerald-800">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          Checked in person by Lodger on {date}: we visited the home and saw the landlord&apos;s ID and proof they can
          rent it out.
        </span>
      </p>
    );
  }
  return (
    <p className="rounded-2xl bg-amber-500/10 p-4 text-sm font-medium text-amber-800">
      Lodger has not checked this home in person yet. Visit it and meet the landlord before you pay.
    </p>
  );
}
