"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import PropertyCard from "@/components/properties/property-card";
import { Button } from "@/components/ui/button";
import type { Property } from "@/types";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Real listings. On large screens vertical scrolling moves the rail sideways. */
export function FeaturedRail({ properties }: { properties: Property[] }) {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLUListElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const el = track.current;
        if (!el) return;
        const distance = () => Math.max(0, el.scrollWidth - el.clientWidth);
        if (distance() < 40) return; // Everything fits: nothing to scroll.
        gsap.to(el, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: root.current,
            start: "top top+=64",
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [properties.length] },
  );

  return (
    <section ref={root} id="featured" aria-labelledby="featured-title" className="overflow-hidden bg-muted/40 py-20 lg:flex lg:min-h-[calc(100vh-4rem)] lg:flex-col lg:justify-center">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-end sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="text-sm font-semibold text-primary">Available now</p>
          <h2 id="featured-title" className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">
            Rooms near campus you can request today
          </h2>
        </div>
        <Button asChild variant="outline" className="w-fit rounded-xl">
          <Link href="/properties">
            Browse all homes <ArrowRight className="ml-1.5 h-4 w-4" />
          </Link>
        </Button>
      </div>

      {properties.length ? (
        <ul
          ref={track}
          className="mx-auto mt-10 flex w-full max-w-7xl snap-x snap-mandatory scroll-pl-4 gap-5 overflow-x-auto px-4 pb-4 sm:scroll-pl-6 sm:px-6 lg:snap-none lg:overflow-visible lg:px-8"
        >
          {properties.map((p, i) => (
            <li key={p.id} className="w-[80%] shrink-0 snap-start sm:w-[45%] lg:w-[340px]">
              <PropertyCard property={p} priority={i < 2} />
            </li>
          ))}
          <li className="flex w-[80%] shrink-0 snap-start sm:w-[45%] lg:w-[340px]">
            <Link
              href="/properties"
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed text-center text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
            >
              <ArrowRight className="h-6 w-6" />
              <span className="font-medium">See every home</span>
            </Link>
          </li>
        </ul>
      ) : (
        <div className="mx-auto mt-10 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-background p-12 text-center text-muted-foreground">
            <Building2 aria-hidden className="h-8 w-8" />
            New homes are listed every week.
            <Link href="/properties" className="font-medium text-primary hover:underline">
              Browse what's available
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
