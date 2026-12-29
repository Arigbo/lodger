import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/shared/json-ld";
import { faqs, type Faq } from "@/components/marketing/content";
import { FaqList } from "@/components/marketing/faq-list";
import { PageHero } from "@/components/marketing/page-hero";
import { Reveal } from "@/components/marketing/reveal";
import { breadcrumbJsonLd, faqJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description: "Answers about renting with Lodger: costs, requests, leases, rent payments, repairs and your account.",
  alternates: { canonical: "/faq" },
};

const groups: Faq["group"][] = ["Students", "Landlords", "Payments", "Account"];

export default function FaqPage() {
  return (
    <>
      <JsonLd
        data={[
          faqJsonLd(faqs),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "FAQ", path: "/faq" },
          ]),
        ]}
      />
      <PageHero eyebrow="Help"
        image="/images/marketing/student-glasses.webp" title="Questions, answered" description="Everything people usually ask about renting and letting with Lodger." />

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[200px_1fr] lg:px-8">
        <nav aria-label="FAQ sections" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-1">
            {groups.map((g) => (
              <li key={g}>
                <a href={`#${g.toLowerCase()}`} className="block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                  {g}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="max-w-3xl space-y-14">
          {groups.map((g) => (
            <Reveal key={g} as="section" id={g.toLowerCase()} className="scroll-mt-24">
              <h2 className="font-headline text-2xl font-bold tracking-tight">{g}</h2>
              <div className="mt-5">
                <FaqList items={faqs.filter((f) => f.group === g)} />
              </div>
            </Reveal>
          ))}

          <div className="rounded-2xl border bg-muted/40 p-6">
            <h2 className="font-semibold">Still stuck?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Our team is happy to help.{" "}
              <Link href="/contact" className="font-medium text-primary hover:underline">
                Contact support
              </Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
