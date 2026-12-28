"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import Magnet from "@/components/react-bits/Magnet";
import { Button } from "@/components/ui/button";
import { Reveal } from "./reveal";

type CtaBandProps = {
  eyebrow?: string;
  title: string;
  body?: string;
  points?: string[];
  primary: { href: string; label: string };
  secondary?: { href: string; label: string };
};

/** Dark closing panel with a magnetic primary button. */
export function CtaBand({ eyebrow, title, body, points, primary, secondary }: CtaBandProps) {
  return (
    <section className="px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
      <Reveal className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-[#0d0f08] px-6 py-14 text-white sm:px-12 sm:py-20 lg:grid lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-12">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,hsl(var(--primary)/0.55),transparent_55%)]" />
        <div className="relative">
          {eyebrow && <p className="text-sm font-semibold text-primary-light">{eyebrow}</p>}
          <h2 className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">{title}</h2>
          {body && <p className="mt-4 max-w-lg text-lg text-white/70">{body}</p>}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Magnet padding={60} magnetStrength={3}>
              <Button asChild size="lg" className="h-12 rounded-xl px-7 text-base">
                <Link href={primary.href}>
                  {primary.label} <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </Magnet>
            {secondary && (
              <Button asChild size="lg" variant="ghost" className="h-12 rounded-xl px-5 text-base text-white hover:bg-white/10 hover:text-white">
                <Link href={secondary.href}>{secondary.label}</Link>
              </Button>
            )}
          </div>
        </div>
        {points && (
          <ul className="relative mt-10 space-y-3 lg:mt-0">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-white/85">
                <Check aria-hidden className="mt-1 h-4 w-4 shrink-0 text-primary-light" /> {p}
              </li>
            ))}
          </ul>
        )}
      </Reveal>
    </section>
  );
}
