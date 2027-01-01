import type { Metadata } from "next";
import PropertyBrowserWithUrlQuery from "@/components/properties/property-browser-url";
import { JsonLd } from "@/components/shared/json-ld";
import { canReadOnServer, getBrowseListings } from "@/lib/data/properties";
import { breadcrumbJsonLd } from "@/lib/seo";

// Built once and served from cache; refreshed every 5 minutes or when a landlord publishes.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Browse student homes near campus",
  description:
    "Search student apartments, rooms and shared houses near your university. Filter by price, bedrooms, amenities and distance to campus.",
  alternates: { canonical: "/properties" },
};

export default async function PropertiesPage() {
  const properties = canReadOnServer() ? await getBrowseListings() : undefined;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Properties", path: "/properties" }])} />
      <PropertyBrowserWithUrlQuery initialProperties={properties} />
    </div>
  );
}
