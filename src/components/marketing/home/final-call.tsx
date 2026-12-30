import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/marketing/reveal";

/** Full-bleed photo close for students, before the landlord panel. */
export function FinalCall() {
  return (
    <section
      aria-labelledby="final-call"
      className="relative isolate overflow-hidden bg-[#0d0f08] text-white"
    >
      {/* Photo on top on phones; on wide screens it fills the right side so the face never sits behind the text. */}
      <div className="relative aspect-[4/3] w-full sm:aspect-[16/9] lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:w-[56%]">
        <Image
          src="/images/marketing/student-campus.webp"
          alt=""
          fill
          sizes="(min-width: 1024px) 56vw, 100vw"
          className="object-cover object-[55%_30%]"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-[#0d0f08] via-[#0d0f08]/10 to-transparent lg:bg-gradient-to-r lg:via-[#0d0f08]/25"
        />
      </div>
      <Reveal className="relative mx-auto max-w-7xl px-4 pb-20 pt-2 sm:px-6 sm:pb-24 lg:px-8 lg:py-32">
        <div className="lg:max-w-[44%]">
          <p className="text-sm font-semibold text-primary-light">Your move</p>
          <h2
            id="final-call"
            className="mt-2 max-w-2xl font-headline text-4xl font-bold tracking-tight sm:text-5xl xl:text-6xl"
          >
            Next session starts sooner than you think.
          </h2>
          <p className="mt-4 max-w-lg text-lg text-white/75">
            The good rooms near campus go first. Look now, save the ones you
            like and message landlords today. It&apos;s free.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              asChild
              size="lg"
              className="h-12 rounded-xl px-7 text-base"
            >
              <Link href="/properties">
                Find my room <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="ghost"
              className="h-12 rounded-xl px-5 text-base text-white hover:bg-white/10 hover:text-white"
            >
              <Link href="/auth/signup?type=student">
                Create a free account
              </Link>
            </Button>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
