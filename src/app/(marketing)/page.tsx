import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { JsonLd } from "@/components/shared/json-ld";
import { commissionPercent, faqs } from "@/components/marketing/content";
import { CtaBand } from "@/components/marketing/cta-band";
import { FaqList } from "@/components/marketing/faq-list";
import { CampusMarquee } from "@/components/marketing/home/campus-marquee";
import { FeaturedRail } from "@/components/marketing/home/featured-rail";
import { FinalCall } from "@/components/marketing/home/final-call";
import { ForSponsors } from "@/components/marketing/home/for-sponsors";
import { HomeHero } from "@/components/marketing/home/hero";
import { Numbers, type Stat } from "@/components/marketing/home/numbers";
import { Statement } from "@/components/marketing/home/statement";
import { StudentLife } from "@/components/marketing/home/student-life";
import { TheHunt } from "@/components/marketing/home/the-hunt";
import { Reveal } from "@/components/marketing/reveal";
import { StepsScroller } from "@/components/marketing/steps-scroller";
import { getAvailableProperties } from "@/lib/data/properties";
import { faqJsonLd } from "@/lib/seo";

export const revalidate = 600;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const distinct = (values: (string | undefined)[]) => [...new Set(values.filter((v): v is string => !!v?.trim()))];

export default async function HomePage() {
  const listings = await getAvailableProperties(48);
  const featured = listings.slice(0, 8);
  const showcase = listings.filter((p) => p.images?.length).slice(0, 3);
  const schools = distinct(listings.map((p) => p.location?.school));
  const areas = distinct(listings.map((p) => p.location?.city));
  const homeFaqs = faqs.filter((f) => f.group === "Students").slice(0, 4);

  // Only real figures: the live listing count is shown once it's meaningful.
  const stats: Stat[] = [
    ...(listings.length >= 10 ? [{ value: listings.length, suffix: listings.length >= 48 ? "+" : "", label: "homes available right now" }] : []),
    ...(schools.length >= 3 ? [{ value: schools.length, label: "universities with homes nearby" }] : []),
    { value: 0, prefix: "₦", label: "to browse, message or request" },
    { value: 4, label: "steps from search to keys" },
    { value: 1, label: "place for your lease, rent and repairs" },
  ].slice(0, 4);

  return (
    <>
      <JsonLd data={faqJsonLd(homeFaqs)} />
      <HomeHero showcase={showcase} quickSearches={[...schools, ...areas]} />
      <CampusMarquee schools={schools} areas={areas} />

      <Statement>
        Finding a room near campus shouldn&apos;t cost you an agent&apos;s fee, a week of phone calls and your peace of mind. So we built
        Lodger.
      </Statement>

      <TheHunt />

      <StudentLife />

      <StepsScroller
        id="how-it-works"
        eyebrow="How it works"
        title="From search to keys in four steps"
        description="No agent to chase. You can do all of it from your phone, between lectures. (Renting with a friend? For now they sign a printed copy of the lease.)"
        set="students"
      />

      <FeaturedRail properties={featured} />

      <ForSponsors />

      <Numbers stats={stats} />

      <section aria-labelledby="home-faq" className="bg-background py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:px-8">
          <Reveal>
            <p className="text-sm font-semibold text-primary">Questions</p>
            <h2 id="home-faq" className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-4xl">
              Still wondering?
            </h2>
            <p className="mt-3 max-w-sm text-muted-foreground">The questions students ask us most. Anything else, message us on WhatsApp.</p>
            <Link href="/faq" className="mt-6 inline-flex items-center gap-1 font-medium text-primary hover:underline">
              Read all questions <ArrowRight className="h-4 w-4" />
            </Link>
          </Reveal>
          <Reveal>
            <FaqList items={homeFaqs} />
          </Reveal>
        </div>
      </section>

      <FinalCall />

      <CtaBand
        eyebrow="Got a property near campus?"
        title="Students are looking for your rooms"
        body="List for free, choose your tenant, sign the lease online and collect rent, all from one dashboard."
        points={["No listing fee", commissionPercent > 0 ? `A clear ${commissionPercent}% service fee on rent paid through Lodger` : "No Lodger fee on rent during launch", "Leases signed online by both sides", "Requests, tenants and repairs in one place"]}
        primary={{ href: "/landlords", label: "How it works for landlords" }}
        secondary={{ href: "/auth/signup?type=landlord", label: "Start listing" }}
      />
    </>
  );
}
