"use client";

import { useRef } from "react";
import { Check, X } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** The usual house-hunting headaches, and what Lodger does about each. Keep every fix true to the app. */
const rows = [
  {
    pain: "Paying an agent just to show you a room",
    fix: "No agent in the middle. Message the landlord yourself, free.",
  },
  {
    pain: "Photos that look nothing like the real thing",
    fix: "Landlords have to add photos of the rooms before a listing goes live.",
  },
  {
    pain: "An agreement on a scrap of paper, or nothing at all",
    fix: "A proper lease you read and sign on your phone, with a copy you keep.",
  },
  {
    pain: "Rent paid, but no receipt to show for it",
    fix: "Every payment is recorded in your history, ready to show anyone who asks.",
  },
  {
    pain: "A landlord who disappears when the tap breaks",
    fix: "Report repairs in the app and follow them until they're fixed.",
  },
];

export function TheHunt() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      // Without motion (or before JS) the final state shows: pain struck out, fix visible.
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>("[data-hunt-row]").forEach((row) => {
          const strike = row.querySelector("[data-strike]");
          const pain = row.querySelector("[data-pain]");
          const fix = row.querySelector("[data-fix]");
          gsap
            .timeline({ scrollTrigger: { trigger: row, start: "top 82%", end: "top 45%", scrub: 0.5 } })
            .from(row, { opacity: 0, y: 40, duration: 0.3 })
            .from(strike, { backgroundSize: "0% 2px", duration: 0.4, ease: "power2.inOut" })
            .fromTo(pain, { opacity: 1 }, { opacity: 0.45, duration: 0.2 }, "<0.2")
            .from(fix, { opacity: 0, x: 30, duration: 0.4 }, "<");
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} aria-labelledby="the-hunt" className="bg-background py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="text-sm font-semibold text-primary">Sound familiar?</p>
          <h2 id="the-hunt" className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">
            House hunting near campus, minus the headache
          </h2>
          <p className="mt-4 max-w-md text-lg text-muted-foreground">
            Every student has a story about finding a place. Here&apos;s what we fixed, so yours is a short one.
          </p>
        </div>

        <ol className="space-y-4">
          {rows.map((row) => (
            <li key={row.pain} data-hunt-row className="grid gap-3 rounded-3xl border bg-card p-5 shadow-sm sm:grid-cols-2 sm:items-center sm:gap-6 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                  <X aria-hidden className="h-4 w-4" />
                </span>
                <p data-pain className="text-base font-medium opacity-45 sm:text-lg">
                  {/* Strikethrough drawn as a background, so it follows every wrapped line. */}
                  <span
                    data-strike
                    className="bg-no-repeat [background-image:linear-gradient(rgb(239_68_68/0.8),rgb(239_68_68/0.8))] [background-position:0_58%] [background-size:100%_2px] [box-decoration-break:clone] [-webkit-box-decoration-break:clone]"
                  >
                    {row.pain}
                  </span>
                </p>
              </div>
              <div data-fix className="flex items-start gap-3 sm:border-l sm:pl-6">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check aria-hidden className="h-4 w-4" />
                </span>
                <p className="text-base font-semibold sm:text-lg">{row.fix}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
