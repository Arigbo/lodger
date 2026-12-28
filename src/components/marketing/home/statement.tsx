"use client";

import ScrollReveal from "@/components/react-bits/ScrollReveal";

/** A single sentence that lights up word by word as it scrolls past. */
export function Statement({ children }: { children: string }) {
  return (
    <section className="bg-background px-4 pb-8 pt-24 sm:px-6 sm:pt-32 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <ScrollReveal
          baseOpacity={0.15}
          enableBlur
          blurStrength={6}
          baseRotation={0}
          textClassName="font-headline text-3xl font-bold leading-[1.15] tracking-tight sm:text-5xl lg:text-6xl"
          wordAnimationEnd="center center"
        >
          {children}
        </ScrollReveal>
      </div>
    </section>
  );
}
