"use client";

import { Suspense, useState, type ComponentProps } from "react";
import { useSearchParams } from "next/navigation";
import PropertyBrowser from "@/components/properties/property-browser";
import { filtersFromParams, searchKeyOf, sortFromParams } from "@/lib/browse-search";

type Props = Omit<ComponentProps<typeof PropertyBrowser>, "initialQuery" | "initialFilters" | "initialSort" | "autoNotify" | "onSearchWritten">;

function BrowserWithQuery(props: Props) {
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const filters = filtersFromParams(params);
  // The browser writes the student's search into the address as they type (so it survives going back
  // or reloading). Only a search that came from elsewhere, like a link or the header search, starts it
  // again; one it wrote itself must not, or typing would reset the box. `notify` isn't part of the key.
  const incoming = searchKeyOf(params.toString());
  const [seen, setSeen] = useState({ mount: 0, address: incoming, written: null as string | null });
  if (incoming !== seen.address) {
    setSeen((s) => ({ mount: incoming === s.written ? s.mount : s.mount + 1, address: incoming, written: null }));
  }
  return (
    <PropertyBrowser
      key={seen.mount}
      {...props}
      initialQuery={q}
      initialFilters={filters}
      initialSort={sortFromParams(params)}
      autoNotify={params.get("notify") === "1"}
      onSearchWritten={(written) => setSeen((s) => ({ ...s, written }))}
    />
  );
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
