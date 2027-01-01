import type { ReactNode } from "react";
import { siteConfig } from "@/config/site";

/** Shared layout for the privacy policy, terms and cookie policy. */
export function LegalPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <>
      <section className="border-b bg-muted/40">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-sm font-semibold text-primary">Legal</p>
          <h1 className="mt-2 font-headline text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
          <p className="mt-4 text-sm text-muted-foreground">Last updated: {siteConfig.legal.lastUpdated}</p>
        </div>
      </section>
      <article className="prose prose-neutral mx-auto max-w-3xl px-4 py-12 dark:prose-invert prose-headings:font-headline prose-headings:tracking-tight prose-h2:mt-10 prose-h2:text-2xl prose-a:text-primary prose-li:my-1 sm:px-6 sm:py-16">
        <div className="text-lg text-muted-foreground">{intro}</div>
        {children}
      </article>
    </>
  );
}

export function MailLink({ email = siteConfig.legal.privacyEmail }: { email?: string }) {
  return <a href={`mailto:${email}`}>{email}</a>;
}
