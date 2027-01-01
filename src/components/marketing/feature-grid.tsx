"use client";

import SpotlightCard from "@/components/react-bits/SpotlightCard";
import { cn } from "@/lib/utils";
import { featureSets, type ContentSet } from "./content";
import { Reveal } from "./reveal";

type FeatureGridProps = {
  eyebrow: string;
  title: string;
  description?: string;
  set: ContentSet;
  tone?: "light" | "dark";
  id?: string;
};

/** Six capabilities in spotlight cards that light up under the pointer. */
export function FeatureGrid({ eyebrow, title, description, set, tone = "light", id }: FeatureGridProps) {
  const features = featureSets[set];
  const dark = tone === "dark";
  return (
    <section id={id} className={cn("py-20 sm:py-28", dark ? "bg-[#0d0f08] text-white" : "bg-background")}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="max-w-2xl">
          <p className={cn("text-sm font-semibold", dark ? "text-primary-light" : "text-primary")}>{eyebrow}</p>
          <h2 className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">{title}</h2>
          {description && <p className={cn("mt-4 text-lg", dark ? "text-white/65" : "text-muted-foreground")}>{description}</p>}
        </Reveal>
        <Reveal stagger={0.08} className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <SpotlightCard
              key={f.title}
              theme={dark ? "dark" : "light"}
              spotlightColor={dark ? "rgba(181, 181, 98, 0.28)" : "rgba(119, 119, 60, 0.16)"}
              className={cn("h-full rounded-2xl border p-6", dark ? "border-white/10 bg-white/[0.03]" : "bg-card")}
            >
              <span className={cn("flex h-11 w-11 items-center justify-center rounded-xl", dark ? "bg-white/10 text-primary-light" : "bg-primary/10 text-primary")}>
                <f.icon aria-hidden className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
              <p className={cn("mt-1.5 text-sm leading-relaxed", dark ? "text-white/65" : "text-muted-foreground")}>{f.body}</p>
            </SpotlightCard>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
