import Link from "next/link";
import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { JsonLd } from "@/components/shared/json-ld";
import { Button } from "@/components/ui/button";
import { faqs } from "@/components/marketing/content";
import { CtaBand } from "@/components/marketing/cta-band";
import { FaqList } from "@/components/marketing/faq-list";
import { FeatureGrid } from "@/components/marketing/feature-grid";
import { PageHero } from "@/components/marketing/page-hero";
import { Reveal } from "@/components/marketing/reveal";
import { StepsScroller } from "@/components/marketing/steps-scroller";
import { breadcrumbJsonLd, faqJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "How it works for students",
  description:
    "Find a home near campus, send a free rental request, sign your lease online and pay rent, all in Lodger. Here's how it works, step by step.",
  alternates: { canonical: "/how-it-works" },
};

const safetyTips = [
  { title: "Keep it in Lodger", body: "Message, sign and pay in the app, so you always have a record of what was agreed." },
  { title: "Never pay before you sign", body: "Don't send a deposit or rent to anyone until you've signed the lease in Lodger." },
  { title: "See it if you can", body: "Ask the landlord for a viewing or a video call before you commit." },
  { title: "Read the whole lease", body: "Check the rent, the dates and the house rules before you sign. Ask about anything unclear." },
  { title: "Report anything odd", body: "If a landlord asks for money off the platform or something feels wrong, report them." },
];

const studentFaqs = faqs.filter((f) => f.group === "Students" || f.group === "Payments");

export default function HowItWorksPage() {
  return (
    <>
      <JsonLd
        data={[
          faqJsonLd(studentFaqs),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "How it works", path: "/how-it-works" },
          ]),
        ]}
      />
      <PageHero
        eyebrow="For students"
        image="/images/marketing/student-campus.webp"
        title="Find your room. Skip the agent."
        description="Four steps from your first search to collecting your keys. Free for students, done on your phone, with everything in writing."
      >
        <Button asChild size="lg" className="h-12 rounded-xl px-6">
          <Link href="/properties">Browse homes</Link>
        </Button>
        <Button asChild size="lg" variant="ghost" className="h-12 rounded-xl px-6 text-white hover:bg-white/10 hover:text-white">
          <Link href="/auth/signup">Create a free account</Link>
        </Button>
      </PageHero>

      <StepsScroller id="steps" eyebrow="Step by step" title="From search to keys" set="students" />

      <FeatureGrid
        eyebrow="What you get"
        title="Built for how Nigerian students actually rent"
        set="students"
        tone="dark"
      />

      <section aria-labelledby="safety" className="bg-background py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl">
            <p className="flex items-center gap-2 text-sm font-semibold text-primary">
              <ShieldCheck className="h-4 w-4" /> Renting safely
            </p>
            <h2 id="safety" className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">
              Five habits that protect you
            </h2>
          </Reveal>
          <Reveal stagger={0.06} as="ol" className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {safetyTips.map((t, i) => (
              <li key={t.title} className="rounded-2xl border bg-card p-5">
                <span className="font-headline text-3xl font-bold text-primary/30">0{i + 1}</span>
                <h3 className="mt-3 font-semibold">{t.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t.body}</p>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      <section aria-labelledby="student-faq" className="border-t bg-muted/30 py-20 sm:py-28">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <Reveal>
            <h2 id="student-faq" className="font-headline text-3xl font-bold tracking-tight sm:text-4xl">
              Common questions
            </h2>
            <div className="mt-8">
              <FaqList items={studentFaqs} />
            </div>
          </Reveal>
        </div>
      </section>

      <CtaBand
        title="Your next room is one search away"
        body="Search homes near your university and send your first request in minutes."
        primary={{ href: "/properties", label: "Browse homes" }}
        secondary={{ href: "/auth/signup", label: "Create a free account" }}
      />
    </>
  );
}
