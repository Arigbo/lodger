import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Flag, HelpCircle, Mail, MessageCircle, Phone } from "lucide-react";
import { support } from "@/components/marketing/content";
import { PageHero } from "@/components/marketing/page-hero";
import { Reveal } from "@/components/marketing/reveal";
import { breadcrumbJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/shared/json-ld";

export const metadata: Metadata = {
  title: "Contact support",
  description: "Get help with your Lodger account, a listing, a lease or a payment. Email, WhatsApp or call the Lodger team.",
  alternates: { canonical: "/contact" },
};

const channels = [
  {
    icon: MessageCircle,
    title: "WhatsApp",
    body: "The quickest way to reach us for anything urgent.",
    action: "Chat on WhatsApp",
    href: support.whatsapp,
    external: true,
  },
  {
    icon: Mail,
    title: "Email",
    body: "Best for account, lease or payment questions. Include any reference numbers.",
    action: support.email,
    href: `mailto:${support.email}`,
  },
  {
    icon: Phone,
    title: "Phone",
    body: "Prefer to talk it through? Give us a call.",
    action: support.phone,
    href: `tel:${support.phone.replace(/\s+/g, "")}`,
  },
];

const topics = [
  { title: "Using Lodger", body: "Costs, requests, leases and payments.", href: "/faq" },
  { title: "Renting as a student", body: "The four steps, and how to rent safely.", href: "/how-it-works" },
  { title: "Letting as a landlord", body: "Listing, choosing tenants and collecting rent.", href: "/landlords" },
];

export default function ContactPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ])}
      />
      <PageHero eyebrow="Support"
        image="/images/marketing/student-portrait.webp" title="We're here to help" description="Questions about a listing, a lease or a payment? Reach the Lodger team the way that suits you." />

      <section aria-label="Ways to contact us" className="bg-background py-16 sm:py-20">
        <Reveal stagger={0.08} className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 sm:px-6 md:grid-cols-3 lg:px-8">
          {channels.map((c) => (
            <a
              key={c.title}
              href={c.href}
              {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="group flex flex-col rounded-2xl border bg-card p-6 transition-colors hover:border-primary/50"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <c.icon aria-hidden className="h-5 w-5" />
              </span>
              <h2 className="mt-5 text-lg font-semibold">{c.title}</h2>
              <p className="mt-1.5 flex-1 text-sm text-muted-foreground">{c.body}</p>
              <span className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-primary">
                {c.action} <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </a>
          ))}
        </Reveal>
      </section>

      <section aria-labelledby="self-help" className="border-t bg-muted/30 py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <Reveal>
            <p className="flex items-center gap-2 text-sm font-semibold text-primary">
              <HelpCircle className="h-4 w-4" /> Find an answer now
            </p>
            <h2 id="self-help" className="mt-2 font-headline text-3xl font-bold tracking-tight">
              Most questions are answered here
            </h2>
            <ul className="mt-6 divide-y rounded-2xl border bg-card">
              {topics.map((t) => (
                <li key={t.href}>
                  <Link href={t.href} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-muted/50">
                    <span>
                      <span className="block font-medium">{t.title}</span>
                      <span className="block text-sm text-muted-foreground">{t.body}</span>
                    </span>
                    <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-amber-950 lg:self-start">
            <p className="flex items-center gap-2 font-semibold">
              <Flag aria-hidden className="h-4 w-4" /> Reporting a problem with a user
            </p>
            <p className="mt-2 text-sm leading-relaxed text-amber-950/80">
              If someone asks you to pay outside Lodger, pressures you to sign, or behaves inappropriately, open your conversation with them in Messages and choose <strong>Report</strong>, or
              message us with their name and what happened. Never send money before signing a lease in Lodger.
            </p>
          </Reveal>
        </div>
      </section>
    </>
  );
}
