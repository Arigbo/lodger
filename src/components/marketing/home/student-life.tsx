"use client";

import { useRef } from "react";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const photos = [
  { src: "/images/marketing/students-group.webp", alt: "A group of students sitting together outside, smiling", speed: -12 },
  { src: "/images/marketing/study-group.webp", alt: "Students gathered around a laptop", speed: 10 },
  { src: "/images/marketing/graduation.webp", alt: "Graduates throwing their caps in the air", speed: -6 },
];

const points = [
  { value: "Near campus", label: "Search by your university, not just a postcode" },
  { value: "On your phone", label: "Request, sign and pay between lectures" },
  { value: "In writing", label: "Every agreement and payment on record" },
];

/** Photos of student life with gentle parallax, and why Lodger fits it. */
export function StudentLife() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
          gsap.fromTo(
            el,
            { yPercent: -Number(el.dataset.parallax) },
            {
              yPercent: Number(el.dataset.parallax),
              ease: "none",
              scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true },
            },
          );
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} aria-labelledby="student-life" className="overflow-hidden bg-background py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <div>
          <p className="text-sm font-semibold text-primary">Made for student life</p>
          <h2 id="student-life" className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">
            A home that fits your timetable and your budget
          </h2>
          <p className="mt-4 max-w-md text-lg text-muted-foreground">
            Lectures, exams, part-time work: finding a place shouldn&apos;t take over your week. Lodger keeps it simple and in one place.
          </p>
          <dl className="mt-8 grid gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {points.map((p) => (
              <div key={p.value} className="rounded-2xl border bg-card p-4">
                <dt className="font-semibold">{p.value}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{p.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="grid h-[420px] grid-cols-5 grid-rows-6 gap-3 sm:h-[520px] sm:gap-4">
          {photos.map((p, i) => (
            <div
              key={p.src}
              className={[
                "relative overflow-hidden rounded-2xl bg-muted",
                ["col-span-3 row-span-6", "col-span-2 row-span-3", "col-span-2 row-span-3"][i],
              ].join(" ")}
            >
              <div data-parallax={p.speed} className="absolute -inset-y-[12%] inset-x-0">
                <Image src={p.src} alt={p.alt} fill sizes="(min-width: 1024px) 35vw, 60vw" className="object-cover" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
