"use client";

import { useRef, useState } from "react";
import { SafeImage } from "@/components/shared/safe-image";
import { Check } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { cn } from "@/lib/utils";
import { stepSets, type ContentSet } from "./content";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type StepsScrollerProps = {
  eyebrow: string;
  title: string;
  description?: string;
  /** Which journey to show. */
  set: ContentSet;
  id?: string;
};

/**
 * "How it works" in four steps. On large screens the section pins and the
 * active step follows the scroll; steps can also be clicked. On phones and
 * with reduced motion it's a plain list.
 */
export function StepsScroller({ eyebrow, title, description, set, id }: StepsScrollerProps) {
  const steps = stepSets[set];
  const root = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        ScrollTrigger.create({
          trigger: pinRef.current,
          start: "top top+=64",
          end: () => `+=${window.innerHeight * 0.8 * steps.length}`,
          pin: true,
          scrub: true,
          snap: { snapTo: 1 / (steps.length - 1), duration: { min: 0.2, max: 0.5 }, ease: "power1.inOut" },
          onUpdate: (self) => setActive(Math.min(steps.length - 1, Math.round(self.progress * (steps.length - 1)))),
        });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [steps.length] },
  );

  const step = steps[active];

  return (
    <section ref={root} id={id} aria-labelledby={id ? `${id}-title` : undefined} className="bg-background">
      {/* Large screens: pinned, scroll-driven */}
      <div ref={pinRef} className="mx-auto hidden min-h-[calc(100vh-4rem)] max-w-7xl items-center gap-16 px-8 py-16 lg:grid lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold text-primary">{eyebrow}</p>
          <h2 id={id ? `${id}-title` : undefined} className="mt-2 font-headline text-4xl font-bold tracking-tight xl:text-5xl">
            {title}
          </h2>
          {description && <p className="mt-4 max-w-md text-lg text-muted-foreground">{description}</p>}
          <ol className="mt-10 space-y-2">
            {steps.map((s, i) => (
              <li key={s.title}>
                <button
                  type="button"
                  onClick={() => setActive(i)}
                  aria-current={i === active ? "step" : undefined}
                  className={cn(
                    "group flex w-full items-start gap-4 rounded-2xl p-4 text-left transition-colors",
                    i === active ? "bg-muted" : "hover:bg-muted/50",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition-colors",
                      i < active && "border-primary bg-primary text-primary-foreground",
                      i === active && "border-primary text-primary",
                    )}
                  >
                    {i < active ? <Check className="h-4 w-4" /> : i + 1}
                  </span>
                  <span>
                    <span className="block font-semibold">{s.title}</span>
                    <span
                      className={cn(
                        "block overflow-hidden text-sm text-muted-foreground transition-all duration-500",
                        i === active ? "mt-1 max-h-24 opacity-100" : "max-h-0 opacity-0",
                      )}
                    >
                      {s.body}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div className="relative">
          <div aria-hidden className="absolute -inset-8 rounded-[3rem] bg-[radial-gradient(circle_at_center,hsl(var(--primary)/0.18),transparent_70%)]" />
          <div className="relative overflow-hidden rounded-[2rem] border bg-card shadow-xl">
            <div className="relative aspect-[16/9] bg-muted">
              {/* Every step's photo is rendered once and cross-faded, so switching steps never waits on a download. */}
              {steps.map((s, i) => (
                <SafeImage
                  key={s.image}
                  src={s.image}
                  alt={i === active ? s.imageAlt : ""}
                  fill
                  sizes="(min-width: 1280px) 600px, 50vw"
                  className={cn("object-cover transition-opacity duration-700", i === active ? "opacity-100" : "opacity-0")}
                />
              ))}
              <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/55 to-transparent p-5 text-white">
                <span className="text-sm font-medium">
                  Step {active + 1} of {steps.length}
                </span>
                <span className="flex gap-1.5">
                  {steps.map((_, i) => (
                    <span key={i} className={cn("h-1.5 rounded-full transition-all duration-500", i === active ? "w-8 bg-white" : "w-1.5 bg-white/50")} />
                  ))}
                </span>
              </div>
            </div>
            <div key={active} className="p-7 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <step.icon className="h-5 w-5" />
                </span>
                <h3 className="font-headline text-2xl font-bold tracking-tight">{step.title}</h3>
              </div>
              <p className="mt-3 text-muted-foreground">{step.body}</p>
              <ul className="mt-5 space-y-2">
                {step.detail.map((d) => (
                  <li key={d} className="flex items-center gap-2.5 text-sm">
                    <Check className="h-4 w-4 shrink-0 text-primary" /> {d}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Phones and tablets: a simple list */}
      <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6 lg:hidden">
        <p className="text-sm font-semibold text-primary">{eyebrow}</p>
        <h2 className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
        {description && <p className="mt-3 text-muted-foreground">{description}</p>}
        <ol className="mt-10 space-y-4">
          {steps.map((s, i) => (
            <li key={s.title} className="overflow-hidden rounded-2xl border bg-card">
              <div className="relative aspect-[16/9] bg-muted">
                <SafeImage src={s.image} alt={s.imageAlt} fill sizes="(min-width: 640px) 640px, 100vw" className="object-cover" />
              </div>
              <div className="p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <s.icon className="h-5 w-5" />
                </span>
                <span className="text-xs font-medium text-muted-foreground">Step {i + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
