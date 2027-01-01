import Link from "next/link";
import type { Metadata } from "next";
import { BadgeCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "What “Verified landlord” means",
  description:
    "The Verified landlord badge on Lodger means a person checked the landlord's ownership or authority document and a photo taken at the property. Here is exactly what was checked, and what wasn't.",
  alternates: { canonical: "/verified-landlords" },
};

/** Linked from every "Verified landlord · checked <month>" badge: says exactly what was checked (honest-claims rule). */
export default function VerifiedLandlordsPage() {
  return (
    <>
      <section className="border-b bg-muted/40">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
            <BadgeCheck aria-hidden className="h-4 w-4" /> Verified landlord
          </p>
          <h1 className="mt-2 font-headline text-4xl font-bold tracking-tight sm:text-5xl">What the badge means</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            “Verified landlord · checked &lt;month&gt;” appears only on landlords a person at Lodger has checked, and only after that check.
          </p>
        </div>
      </section>
      <article className="prose prose-neutral mx-auto max-w-3xl px-4 py-12 dark:prose-invert prose-headings:font-headline prose-headings:tracking-tight prose-h2:mt-10 prose-h2:text-2xl prose-a:text-primary sm:px-6 sm:py-16">
        <h2>What we checked</h2>
        <ul>
          <li>
            <strong>One document</strong> showing the landlord owns the home or may rent it out: a utility bill for the property in their name, an
            ownership paper (such as a C of O or deed of assignment), a tenancy or management agreement, or a caretaker&apos;s authority letter from the
            owner.
          </li>
          <li>
            <strong>A photo the landlord took at the property</strong>, which we compared with the document and their listing photos.
          </li>
          <li>That the name on the document matches the landlord&apos;s Lodger account, or that the letter names them as the owner&apos;s caretaker.</li>
        </ul>
        <p>The month on the badge is when that check was done. The documents are deleted once the check is finished.</p>

        <h2>What we did not check</h2>
        <ul>
          <li>We did not check the landlord&apos;s national identity (NIN or BVN) or phone number.</li>
          <li>We did not inspect the home in person, or check its condition, rent or the services it includes.</li>
          <li>A verified landlord&apos;s listings still go through the same automated listing checks as everyone else&apos;s.</li>
        </ul>

        <h2>Every listing is checked, verified or not</h2>
        <p>
          Before any listing is shown to students, Lodger checks its photos, rent, map pin and description, and looks for photos or text copied from other
          listings. Anything unusual is held for a person to review, usually within 24 hours.
        </p>

        <h2>Stay safe</h2>
        <p>
          The badge is one signal, not a guarantee. Never pay before you&apos;ve seen the home and signed the lease in Lodger. If a landlord asks for money
          before a viewing, or a listing looks wrong, use <strong>Report this listing</strong> on its page. We remove the badge if a report against the
          landlord is upheld.
        </p>
        <p>
          <Link href="/properties">Browse homes</Link> · <Link href="/how-it-works">How Lodger works</Link>
        </p>
      </article>
    </>
  );
}
