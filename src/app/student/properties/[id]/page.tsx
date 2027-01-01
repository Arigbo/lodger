import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PropertyDetail from "@/components/properties/property-detail";
import { canReadOnServer, getPropertyById, getSimilarProperties } from "@/lib/data/properties";
import { propertyMetadata } from "@/lib/seo";
import { isListingLive } from "@/lib/listing-moderation";

export const revalidate = 300;

// Each listing page is built on its first visit, then served from cache and
// refreshed every 5 minutes or when a landlord publishes or edits.
export const dynamicParams = true;
export async function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const found = await getPropertyById((await params).id);
  // Listings held for review or rejected are not public (their landlord still sees them, client-side).
  const property = found && isListingLive(found) ? found : null;
  // Canonical points at the public listing; dashboard copies stay out of the index.
  return property ? { ...propertyMetadata(property), robots: { index: false, follow: true } } : { title: "Property not found" };
}

export default async function StudentPropertyPage({ params }: Params) {
  const { id } = await params;
  const property = await getPropertyById(id);
  // Without Admin credentials (e.g. local dev) fall back to client-side loading.
  if (!canReadOnServer()) return <PropertyDetail initialProperty={null} propertyId={id} />;
  if (!property) notFound();
  // Held or rejected: no server copy; the page loads client-side so the landlord can still see it.
  if (!isListingLive(property)) return <PropertyDetail initialProperty={null} propertyId={id} />;
  const similar = await getSimilarProperties(property);
  return <PropertyDetail initialProperty={property} initialSimilar={similar} propertyId={id} />;
}
