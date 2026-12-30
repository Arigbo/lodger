"use client";

import { Suspense, type ComponentProps } from "react";
import { useSearchParams } from "next/navigation";
import PropertyBrowser from "@/components/properties/property-browser";
import { filtersFromParams } from "@/lib/browse-search";

type Props = Omit<ComponentProps<typeof PropertyBrowser>, "initialQuery" | "initialFilters" | "autoNotify">;

function BrowserWithQuery(props: Props) {
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const filters = filtersFromParams(params);
  // `notify` is dropped from the address once handled, so it isn't part of the key.
  const key = [q, filters.school, filters.city, filters.state, filters.price, filters.propertyType].join("|");
  return <PropertyBrowser key={key} {...props} initialQuery={q} initialFilters={filters} autoNotify={params.get("notify") === "1"} />;
}

/**
 * The browse page reads `?q=` (and the filters a home alert link carries:
 * `school`, `city`, `state`, `maxPrice`, `type`) in the browser, so the page
 * itself can be built once and served from cache to every visitor. The
 * fallback (also what search engines see) is the same listing grid without a
 * search term.
 */
export default function PropertyBrowserWithUrlQuery(props: Props) {
  return (
    <Suspense fallback={<PropertyBrowser {...props} />}>
      <BrowserWithQuery {...props} />
    </Suspense>
  );
}
