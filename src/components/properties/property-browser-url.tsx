"use client";

import { Suspense, type ComponentProps } from "react";
import { useSearchParams } from "next/navigation";
import PropertyBrowser from "@/components/properties/property-browser";

type Props = Omit<ComponentProps<typeof PropertyBrowser>, "initialQuery">;

function BrowserWithQuery(props: Props) {
  const q = useSearchParams().get("q") ?? "";
  return <PropertyBrowser key={q} {...props} initialQuery={q} />;
}

/**
 * The browse page reads `?q=` in the browser, so the page itself can be built
 * once and served from cache to every visitor. The fallback (also what search
 * engines see) is the same listing grid without a search term.
 */
export default function PropertyBrowserWithUrlQuery(props: Props) {
  return (
    <Suspense fallback={<PropertyBrowser {...props} />}>
      <BrowserWithQuery {...props} />
    </Suspense>
  );
}
