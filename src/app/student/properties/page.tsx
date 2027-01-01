import type { Metadata } from "next";
import PropertyBrowserWithUrlQuery from "@/components/properties/property-browser-url";
import { canReadOnServer, getBrowseListings } from "@/lib/data/properties";

// Built once and served from cache; refreshed every 5 minutes or when a landlord publishes.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Find a property",
  alternates: { canonical: "/properties" },
};

export default async function StudentPropertiesPage() {
  // Shared, cached listings (see lib/data/properties.ts) instead of a per-visit query.
  const properties = canReadOnServer() ? await getBrowseListings() : undefined;
  // Reads ?q= and the filters a home alert link carries (e.g. back from signing up).
  return <PropertyBrowserWithUrlQuery initialProperties={properties} />;
}
