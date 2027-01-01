"use client";

import type { CSSProperties } from "react";
import CountUp from "@/components/react-bits/CountUp";

export type Stat = { value: number; label: string; prefix?: string; suffix?: string };

/** Honest numbers only: counts come from real data or describe the product. */
export function Numbers({ stats }: { stats: Stat[] }) {
  return (
    <section aria-label="Lodger at a glance" className="border-y bg-background py-16 sm:py-20">
      <dl
        className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 sm:px-6 md:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))] lg:px-8"
        style={{ "--cols": stats.length } as CSSProperties}
      >
        {stats.map((s) => (
          <div key={s.label} className="text-center md:text-left">
            <dd className="font-headline text-4xl font-bold tracking-tight sm:text-5xl">
              {/* Small numbers show as they are: counting up from 0 read as "0 steps" before it ran. */}
              {s.value < 10 ? (
                `${s.prefix ?? ""}${s.value}${s.suffix ?? ""}`
              ) : (
                <CountUp to={s.value} prefix={s.prefix} suffix={s.suffix} duration={1.6} separator="," />
              )}
            </dd>
            <dt className="mt-2 text-sm text-muted-foreground">{s.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}
