import type { ReactNode } from "react";

/** Plain, readable layout for legal documents. */
export function LegalPage({ title, updated, intro, children }: { title: string; updated: string; intro: string; children: ReactNode }) {
  return (
    <>
      <section className="border-b bg-muted/40">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-sm font-semibold text-primary">Legal</p>
          <h1 className="mt-2 font-headline text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
          <p className="mt-4 text-lg text-muted-foreground">{intro}</p>
          <p className="mt-4 text-sm text-muted-foreground">Last updated {updated}</p>
        </div>
      </section>
      <article className="prose prose-neutral mx-auto max-w-3xl px-4 py-12 dark:prose-invert prose-headings:font-headline prose-headings:tracking-tight prose-a:text-primary sm:px-6 sm:py-16">
        {children}
      </article>
    </>
  );
}
