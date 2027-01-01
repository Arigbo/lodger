"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { GraduationCap, MapPin, Search } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import BlurText from "@/components/react-bits/BlurText";
import RotatingText from "@/components/react-bits/RotatingText";
import ShinyText from "@/components/react-bits/ShinyText";
import { Button } from "@/components/ui/button";
import { optimizedImageProps } from "@/config/images";
import { perPeriod } from "@/lib/rent";
import { formatPrice } from "@/lib/utils";
import type { Property } from "@/types";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// WebGL background: client only, and never blocks the first paint.
const Aurora = dynamic(() => import("@/components/react-bits/Aurora"), { ssr: false });

type HeroProps = {
  /** Up to three real listings shown as floating cards. */
  showcase: Property[];
  /** Real nearby universities/areas, used as quick searches. */
  quickSearches: string[];
};

export function HomeHero({ showcase, quickSearches }: HeroProps) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-hero-fade]", { y: 24, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.12, delay: 0.5 });
        gsap.from("[data-hero-card]", {
          y: 80,
          opacity: 0,
          rotate: (i) => [-8, 6, -3][i] ?? 0,
          duration: 1.2,
          ease: "power4.out",
          stagger: 0.15,
          delay: 0.35,
        });
        // Cards drift apart as the visitor scrolls past the hero.
        gsap.to("[data-hero-card]", {
          yPercent: (i) => [-18, -40, -8][i] ?? 0,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} className="relative isolate overflow-hidden bg-[#0d0f08] text-white">
      <div aria-hidden className="absolute inset-0 -z-10 opacity-70">
        <Aurora colorStops={["#4b4b22", "#b5b562", "#77773c"]} amplitude={1.1} blend={0.6} speed={0.6} />
      </div>
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,transparent_30%,#0d0f08_75%)]" />

      <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:px-8 lg:py-20">
        <div>
          <div data-hero-fade className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-primary-light" />
            <ShinyText text="Free for students · No agent in the middle" color="rgba(255,255,255,0.75)" shineColor="#ffffff" speed={3} />
          </div>

          <h1 className="font-headline text-[2.6rem] font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
            {/* Plain text with a CSS fade, so the first line shows at first paint even before (or without) the page's scripts. */}
            <span className="block duration-700 animate-in fade-in slide-in-from-bottom-3 motion-reduce:animate-none">Your room near campus,</span>
            <span className="mt-1 flex flex-wrap items-baseline gap-x-3">
              <span data-hero-fade>minus the</span>
              <RotatingText
                texts={["agent wahala.", "guesswork.", "paperwork.", "stress."]}
                rotationInterval={2400}
                staggerDuration={0.02}
                staggerFrom="last"
                // Pop the leaving word out of the layout, so the pill is never empty between words.
                animatePresenceMode="popLayout"
                mainClassName="overflow-hidden rounded-2xl bg-primary px-3 pb-1 text-primary-foreground sm:px-4"
                splitLevelClassName="overflow-hidden"
                aria-label="agent wahala, guesswork, paperwork, stress"
              />
            </span>
          </h1>

          <BlurText
            text="See photos of the actual rooms, chat with the landlord directly, then sign your lease and pay rent from your phone. Lodger is free for students."
            className="mt-6 max-w-xl text-lg leading-relaxed text-white/75 sm:text-xl"
            delay={35}
            animateBy="words"
            direction="bottom"
            trigger="load"
          />

          <form
            data-hero-fade
            action="/properties"
            method="get"
            role="search"
            className="mt-8 flex max-w-xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-2xl shadow-black/40 sm:flex-row"
          >
            <label htmlFor="hero-search" className="sr-only">
              Search by university, city or area
            </label>
            <div className="relative flex-1">
              <Search aria-hidden className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input
                id="hero-search"
                name="q"
                type="search"
                placeholder="Your school or area, e.g. UNILAG, Choba"
                className="h-12 w-full rounded-xl bg-transparent pl-12 pr-4 text-base text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
            <Button type="submit" size="lg" className="h-12 rounded-xl px-6 text-base">
              Search homes
            </Button>
          </form>

          {quickSearches.length > 0 && (
            <div data-hero-fade className="mt-5 flex flex-wrap items-center gap-2 text-sm text-white/60">
              <span>Popular:</span>
              {quickSearches.slice(0, 4).map((q) => (
                <Link
                  key={q}
                  href={`/properties?q=${encodeURIComponent(q)}`}
                  className="rounded-full border border-white/15 px-3 py-1 text-white/80 transition-colors hover:border-white/40 hover:text-white"
                >
                  {q}
                </Link>
              ))}
            </div>
          )}
        </div>

        {showcase.length < 2 && (
          // Not enough live listings to show yet: students instead of an empty space.
          <div aria-hidden className="relative mx-auto hidden h-[540px] w-full max-w-lg lg:block">
            {[
              { src: "/images/marketing/student-ankara.webp", cls: "left-0 top-0 h-[400px] w-64 -rotate-3" },
              { src: "/images/marketing/student-campus.webp", cls: "bottom-0 right-0 h-64 w-72 rotate-2" },
            ].map((photo) => (
              <div key={photo.src} data-hero-card className={`absolute overflow-hidden rounded-3xl shadow-2xl shadow-black/50 ring-1 ring-white/10 ${photo.cls}`}>
                <Image src={photo.src} alt="" fill priority sizes="300px" className="object-cover" />
              </div>
            ))}
          </div>
        )}

        {showcase.length >= 2 && (
          <div aria-hidden className="relative mx-auto hidden h-[540px] w-full max-w-lg lg:block">
            {showcase.slice(0, 3).map((p, i) => (
              <div
                key={p.id}
                data-hero-card
                className={[
                  "absolute w-60 overflow-hidden rounded-2xl bg-white text-foreground shadow-2xl shadow-black/50 ring-1 ring-black/5",
                  ["left-0 top-0 -rotate-6", "right-0 top-10 rotate-3", "left-1/2 top-[250px] -translate-x-1/2 -rotate-2"][i],
                ].join(" ")}
              >
                <div className="relative aspect-[4/3] bg-muted">
                  {p.images?.[0] && <Image {...optimizedImageProps(p.images[0])} alt="" fill sizes="240px" className="object-cover" />}
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium">{p.type}</span>
                </div>
                <div className="p-3.5">
                  <p className="line-clamp-1 text-sm font-semibold">{p.title}</p>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                    {p.location?.school ? <GraduationCap className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                    {p.location?.school ? `Near ${p.location.school}` : p.location?.city}
                  </p>
                  <p className="mt-2 text-sm">
                    <span className="font-semibold">{formatPrice(p.price, p.currency)}</span>
                    <span className="text-muted-foreground"> {perPeriod(p)}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
