'use client';

import { cn } from '@/lib/utils';
import type { RentPeriod } from '@/lib/rent';

const OPTIONS: { value: RentPeriod; label: string; hint: string }[] = [
  { value: 'year', label: 'Per year', hint: 'Usual near campus' },
  { value: 'month', label: 'Per month', hint: 'Paid monthly' },
];

/** Chooses whether a listing's price is for a year or a month. */
export function RentPeriodToggle({ value, onChange }: { value: RentPeriod; onChange: (value: RentPeriod) => void }) {
  return (
    <div role="radiogroup" aria-label="Rent is charged" className="grid grid-cols-2 gap-3">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-2xl border px-4 py-3 text-left transition-colors',
            value === option.value ? 'border-primary bg-primary/5 text-primary' : 'border-border hover:border-primary/40',
          )}
        >
          <span className="block text-sm font-bold">{option.label}</span>
          <span className="block text-xs text-muted-foreground">{option.hint}</span>
        </button>
      ))}
    </div>
  );
}
