"use client";

import { GraduationCap, MapPin } from "lucide-react";
import LogoLoop from "@/components/react-bits/LogoLoop";

/** Universities and areas that real listings are near, scrolling past. */
export function CampusMarquee({ schools, areas }: { schools: string[]; areas: string[] }) {
  const items = [
    ...schools.map((s) => ({ key: s, icon: GraduationCap, label: s })),
    ...areas.map((a) => ({ key: a, icon: MapPin, label: a })),
  ];
  if (items.length < 3) return null;
  return (
    <section aria-label="Where you'll find homes" className="border-b bg-background py-6">
      <LogoLoop
        logos={items.map(({ key, icon: Icon, label }) => ({
          title: label,
          node: (
            <span key={key} className="flex items-center gap-2 whitespace-nowrap text-base font-medium text-muted-foreground">
              <Icon aria-hidden className="h-4 w-4 text-primary" /> {label}
            </span>
          ),
        }))}
        speed={40}
        gap={48}
        logoHeight={24}
        pauseOnHover
        fadeOut
        fadeOutColor="hsl(var(--background))"
        ariaLabel="Universities and areas with homes on Lodger"
      />
    </section>
  );
}
