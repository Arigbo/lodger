import Image from "next/image";
import { FileSignature, ReceiptText, ShieldCheck } from "lucide-react";
import { Reveal } from "@/components/marketing/reveal";

const points = [
  { icon: FileSignature, title: "A signed lease", body: "Download it and send it to them. The rent, the dates and the rules, in writing." },
  { icon: ReceiptText, title: "Every payment on record", body: "No more \u201csend me the receipt\u201d. Each payment is in your history." },
  { icon: ShieldCheck, title: "No money before a lease", body: "In Lodger, rent is only paid after you and the landlord have both signed the lease." },
];

/** Most students don't pay their own rent: speak to whoever does. */
export function ForSponsors() {
  return (
    <section aria-labelledby="for-sponsors" className="bg-background py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <Reveal className="relative order-last mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-[2rem] lg:order-first">
          <Image
            src="/images/marketing/landlord-smile.webp"
            alt="An older man laughing"
            fill
            sizes="(min-width: 1024px) 28rem, 90vw"
            className="object-cover"
          />
          <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/95 p-4 text-sm shadow-xl backdrop-blur">
            <p className="font-semibold">&ldquo;So where exactly is my money going?&rdquo;</p>
            <p className="mt-1 text-muted-foreground">Now you can show them, in one tap.</p>
          </div>
        </Reveal>

        <Reveal>
          <p className="text-sm font-semibold text-primary">For parents and sponsors</p>
          <h2 id="for-sponsors" className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-5xl">
            Mum and Dad will like it too
          </h2>
          <p className="mt-4 max-w-lg text-lg text-muted-foreground">
            If someone else is paying your rent, they want to know it&apos;s going to the right place. Lodger keeps everything in writing, so you
            can show them exactly what they&apos;re paying for.
          </p>
          <ul className="mt-8 space-y-5">
            {points.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon aria-hidden className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-0.5 text-muted-foreground">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
