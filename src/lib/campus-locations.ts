/**
 * Rough centres of the campuses Lodger serves first, used only to start the
 * listing map near the right place and to rank address search results (so
 * "Choba" finds the one by UNIPORT). Landlords still drop the exact pin.
 */
const CAMPUS_CENTRES: Record<string, { lat: number; lng: number }> = {
  'University of Lagos': { lat: 6.5158, lng: 3.3966 },
  'Yaba College of Technology': { lat: 6.5189, lng: 3.3747 },
  'Lagos State University': { lat: 6.4667, lng: 3.2006 },
  'University of Port Harcourt': { lat: 4.9031, lng: 6.9218 },
  'Rivers State University': { lat: 4.8049, lng: 6.9792 },
  'University of Ibadan': { lat: 7.4443, lng: 3.8997 },
  'Obafemi Awolowo University': { lat: 7.5185, lng: 4.5276 },
  'University of Nigeria, Nsukka': { lat: 6.8663, lng: 7.4103 },
  'University of Benin': { lat: 6.3994, lng: 5.6135 },
};

/** Where a campus is, roughly, if we know it. */
export function campusCentre(school: string | null | undefined): { lat: number; lng: number } | undefined {
  return school ? CAMPUS_CENTRES[school.trim()] : undefined;
}
