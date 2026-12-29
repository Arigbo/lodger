import type { Metadata } from "next";
import { Check, FileText, Handshake, Receipt, ShieldCheck, Users, X } from "lucide-react";
import { JsonLd } from "@/components/shared/json-ld";
import { CtaBand } from "@/components/marketing/cta-band";
import { Statement } from "@/components/marketing/home/statement";
import { PageHero } from "@/components/marketing/page-hero";
import { Reveal } from "@/components/marketing/reveal";
import { breadcrumbJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "About us",
  description:
    "Lodger is a student housing platform built by Ancients. We bring the search, the lease, rent payments and repairs into one place, for students and landlords.",
  alternates: { canonical: "/about" },
};

const before = [
  "Hunting through group chats and agents for listings",
  "Paying cash or transfers with nothing in writing",
  "Paper agreements that get lost or never get signed",
  "Chasing landlords by phone when something breaks",
];

const after = [
  "Homes with photos, prices and a map, in one search",
  "Every payment recorded, for both sides",
  "Leases read and signed online, with a copy for each",
  "Repairs reported and tracked until they're fixed",
];

const principles = [
  {
    icon: FileText,
    title: "Everything in writing",
    body: "Requests, messages, leases and payments are recorded, so nobody has to rely on memory or goodwill.",
  },
  {
    icon: Users,
    title: "Students first",
    body: "Students never pay to search, message or request. We design for a phone, a budget and a busy timetable.",
  },
  {
    icon: Handshake,
    title: "Fair to landlords",
    body: "Landlords list for free, choose their tenants and get paid on time, with tools that save them work.",
  },
  {
    icon: ShieldCheck,
    title: "Checked homes, starting now",
    body: "We're beginning in-person checks of homes and landlords, starting near the University of Port Harcourt.",
  },
  {
    icon: Receipt,
    title: "Honest about what we do",
    body: "We tell you plainly what Lodger handles, what it costs, and where you should still use your own judgement.",
  },
];

const team = [
  {
    name: "Arigbo Jesse",
    role: "Founder",
    education: "B.Sc. Computer Science",
    bio: "Started Lodger to make finding a student home simpler and fairer, and leads the product and the company.",
  },
  {
    name: "Daniel Oye",
    role: "Co-founder & Software Engineer",
    education: "B.Sc. Microbiology",
    bio: "Builds the platform behind Lodger, bringing an analytical, data-driven approach from a science background.",
  },
  {
    name: "Sammie (Sampha)",
    role: "Co-founder & Lead Designer",
    education: "B.Sc. Computer Science",
    bio: "Shapes how Lodger looks and feels, so every step is clear for students and landlords alike.",
  },
];

const initials = (name: string) =>
  name
    .replace(/\(.*\)/, "")
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

export default function AboutPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "About", path: "/about" },
        ])}
      />
      <PageHero
        eyebrow="About Lodger"
        image="/images/marketing/students-together.webp"
        title="We're making student renting simple and fair"
        description="Lodger brings the search, the lease, rent and repairs into one place, so students and landlords can rent with confidence."
      />

      <section aria-labelledby="why" className="bg-background py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl">
            <p className="text-sm font-semibold text-primary">Why we built it</p>
            <h2 id="why" className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">
              Renting near campus was harder than it needed to be
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Students were piecing a move together from group chats, phone calls and paper. Landlords were doing the same from the other side.
              Lodger replaces the scattered parts with one clear process.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-4 md:grid-cols-2">
            <Reveal className="rounded-2xl border bg-muted/40 p-6 sm:p-8">
              <h3 className="font-semibold text-muted-foreground">Before</h3>
              <ul className="mt-5 space-y-4">
                {before.map((b) => (
                  <li key={b} className="flex gap-3 text-muted-foreground">
                    <X aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-red-500/70" /> {b}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.1} className="rounded-2xl border border-primary/30 bg-primary/5 p-6 sm:p-8">
              <h3 className="font-semibold text-primary">With Lodger</h3>
              <ul className="mt-5 space-y-4">
                {after.map((a) => (
                  <li key={a} className="flex gap-3">
                    <Check aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> {a}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      <Statement>
        Our aim is simple: finding a student home should feel as easy as everything else you do on your phone, with honest listings, clear
        agreements and a record of every payment.
      </Statement>

      <section aria-labelledby="principles" className="bg-background py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl">
            <p className="text-sm font-semibold text-primary">What we believe</p>
            <h2 id="principles" className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">
              The principles behind every feature
            </h2>
          </Reveal>
          <Reveal stagger={0.08} className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {principles.map((p) => (
              <div key={p.title} className="rounded-2xl border bg-card p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <p.icon aria-hidden className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-semibold">{p.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      <section aria-labelledby="team" className="border-t bg-muted/30 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl">
            <p className="text-sm font-semibold text-primary">The team</p>
            <h2 id="team" className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">
              Built by Ancients
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">A small team building the student housing platform we wished we'd had.</p>
          </Reveal>
          <Reveal stagger={0.1} className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
            {team.map((m) => (
              <article key={m.name} className="rounded-2xl border bg-card p-6">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0d0f08] font-headline text-xl font-bold text-primary-light">
                  {initials(m.name)}
                </span>
                <h3 className="mt-5 text-lg font-semibold">{m.name}</h3>
                <p className="text-sm font-medium text-primary">{m.role}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{m.education}</p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{m.bio}</p>
              </article>
            ))}
          </Reveal>
        </div>
      </section>

      <CtaBand
        title="Come and rent the better way"
        body="Whether you're looking for a room or letting one, Lodger keeps it simple."
        primary={{ href: "/properties", label: "Browse homes" }}
        secondary={{ href: "/landlords", label: "I'm a landlord" }}
      />
    </>
  );
}
