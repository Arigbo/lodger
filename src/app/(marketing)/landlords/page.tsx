import Link from "next/link";
import type { Metadata } from "next";
import { Check } from "lucide-react";
import { JsonLd } from "@/components/shared/json-ld";
import { Button } from "@/components/ui/button";
import { commissionPercent, faqs, feeShortLabel } from "@/components/marketing/content";
import { CtaBand } from "@/components/marketing/cta-band";
import { FaqList } from "@/components/marketing/faq-list";
import { FeatureGrid } from "@/components/marketing/feature-grid";
import { PageHero } from "@/components/marketing/page-hero";
import { Reveal } from "@/components/marketing/reveal";
import { StepsScroller } from "@/components/marketing/steps-scroller";
import { breadcrumbJsonLd, faqJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "For landlords: list your property for students",
  description:
    "List your property for free, choose your student tenant, sign the lease online and collect rent by card or transfer, all from one dashboard.",
  alternates: { canonical: "/landlords" },
};

const costs = [
  { item: "Creating and publishing listings", price: "Free" },
  { item: "Receiving and answering rental requests", price: "Free" },
  { item: "Digital leases and signatures", price: "Free" },
  { item: "Rent paid through Lodger by card", price: feeShortLabel },
  { item: "Rent paid to you directly (recorded as offline)", price: "No fee" },
];

const landlordFaqs = faqs.filter((f) => f.group === "Landlords" || f.group === "Payments");

export default function LandlordsPage() {
  return (
    <>
      <JsonLd
        data={[
          faqJsonLd(landlordFaqs),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "For landlords", path: "/landlords" },
          ]),
        ]}
      />
      <PageHero
        eyebrow="For landlords"
        image="/images/marketing/lagos.webp"
        title="Students need rooms every session. Let them find yours."
        description="List for free, pick the tenant you want, sign the lease online and track every payment, all from one dashboard."
      >
        <Button asChild size="lg" className="h-12 rounded-xl px-6">
          <Link href="/auth/signup?type=landlord">Start listing for free</Link>
        </Button>
        <Button asChild size="lg" variant="ghost" className="h-12 rounded-xl px-6 text-white hover:bg-white/10 hover:text-white">
          <Link href="/auth/login">Landlord sign in</Link>
        </Button>
      </PageHero>

      <StepsScroller
        id="steps"
        eyebrow="How it works"
        title="From listing to rent day"
        description="Most landlords publish their first listing in one sitting. Drafts save as you go."
        set="landlords"
      />

      <FeatureGrid eyebrow="Your dashboard" title="Everything about your lets, in one place" set="landlords" tone="dark" />

      <section aria-labelledby="pricing" className="bg-background py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <Reveal>
            <p className="text-sm font-semibold text-primary">What it costs</p>
            <h2 id="pricing" className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">
              {commissionPercent > 0 ? "Free to list. One clear fee." : "Free to list. No fee during launch."}
            </h2>
            <p className="mt-4 max-w-md text-lg text-muted-foreground">
              Lodger doesn&apos;t charge you to list, find a tenant or sign a lease.{" "}
              {commissionPercent > 0 ? (
                <>
                  When rent is paid through Lodger, we keep {commissionPercent}% as our service fee and you receive the rest. You see it when
                  you set your price, and students pay nothing extra on top.
                </>
              ) : (
                <>
                  There&apos;s no Lodger fee during launch either: when rent is paid through Lodger, you receive the full rent, and students
                  pay nothing extra on top.
                </>
              )}
            </p>
          </Reveal>
          <Reveal>
            <ul className="divide-y rounded-2xl border bg-card">
              {costs.map((c) => (
                <li key={c.item} className="flex items-center justify-between gap-4 px-5 py-4 text-sm">
                  <span className="flex items-center gap-3">
                    <Check aria-hidden className="h-4 w-4 shrink-0 text-primary" /> {c.item}
                  </span>
                  <span className="shrink-0 font-semibold">{c.price}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section aria-labelledby="landlord-faq" className="border-t bg-muted/30 py-20 sm:py-28">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <Reveal>
            <h2 id="landlord-faq" className="font-headline text-3xl font-bold tracking-tight sm:text-4xl">
              Questions from landlords
            </h2>
            <div className="mt-8">
              <FaqList items={landlordFaqs} />
            </div>
          </Reveal>
        </div>
      </section>

      <CtaBand
        title="Your next tenant is already looking"
        body="It's free, and you can save a draft and finish it later."
        points={["Guided listing with drafts", "Lease template generated for you", "Requests from students near you"]}
        primary={{ href: "/auth/signup?type=landlord", label: "Start listing for free" }}
        secondary={{ href: "/contact", label: "Talk to us" }}
      />
    </>
  );
}
