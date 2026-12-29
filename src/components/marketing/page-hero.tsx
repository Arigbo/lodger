"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import BlurText from "@/components/react-bits/BlurText";
import SplitText from "@/components/react-bits/SplitText";

type PageHeroProps = {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
  /** Optional background photo (public path); darkened so the text stays readable. */
  image?: string;
};

/** Hero for inner marketing pages: animated title, short intro, optional actions. */
export function PageHero({ eyebrow, title, description, children, image }: PageHeroProps) {
  return (
    <section className="relative isolate overflow-hidden border-b bg-[#0d0f08] text-white">
      {image && (
        <>
          <Image src={image} alt="" fill priority sizes="100vw" className="-z-20 object-cover" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0d0f08] via-[#0d0f08]/85 to-[#0d0f08]/40" />
        </>
      )}
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_0%,hsl(var(--primary)/0.55),transparent_60%),radial-gradient(ellipse_at_90%_100%,hsl(var(--primary)/0.25),transparent_55%)]" />
      <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:48px_48px]" />
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
        <p className="text-sm font-semibold text-primary-light">{eyebrow}</p>
        <h1 className="mt-3 max-w-4xl font-headline text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
          <SplitText text={title} tag="span" textAlign="left" splitType="words" delay={70} duration={1} trigger="load" className="block" />
        </h1>
        <BlurText
          text={description}
          className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70 sm:text-xl"
          delay={25}
          animateBy="words"
          direction="bottom"
          trigger="load"
        />
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}
