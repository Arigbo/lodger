import { campusCentre } from '@/lib/campus-locations';
import type { CheckResult } from '@/lib/listing-moderation';

/** A pin further than this from the chosen campus goes to review. */
export const MAX_CAMPUS_DISTANCE_KM = 25;

/** Rough bounding box of Nigeria, for listings whose campus location we don't know yet. */
const NIGERIA_BOUNDS = { minLat: 4.0, maxLat: 14.0, minLng: 2.6, maxLng: 14.7 };

/** Great-circle distance in kilometres. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

type LocationInput = { lat?: number | null; lng?: number | null; school?: string | null; country?: string };

export function checkLocation(location: LocationInput): CheckResult {
  const label = 'Map pin near the chosen campus';
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (!location.lat || !location.lng || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { id: 'location', label, outcome: 'review', reason: 'The listing has no map pin. Drop the pin on the house so students can judge the distance to campus.' };
  }
  const campus = campusCentre(location.school);
  if (campus) {
    const km = distanceKm({ lat, lng }, campus);
    return km <= MAX_CAMPUS_DISTANCE_KM
      ? { id: 'location', label, outcome: 'pass', reason: '', detail: { km: Math.round(km * 10) / 10 } }
      : {
          id: 'location',
          label,
          outcome: 'review',
          reason: `The map pin is about ${Math.round(km)} km from ${location.school}. Check the pin is on the house, or choose the campus it's really near.`,
          detail: { km: Math.round(km), school: location.school },
        };
  }
  const nigeria = !location.country || /^(nigeria|ng)$/i.test(location.country.trim());
  if (nigeria) {
    const inside = lat >= NIGERIA_BOUNDS.minLat && lat <= NIGERIA_BOUNDS.maxLat && lng >= NIGERIA_BOUNDS.minLng && lng <= NIGERIA_BOUNDS.maxLng;
    if (!inside) return { id: 'location', label, outcome: 'review', reason: "The map pin isn't in Nigeria. Move the pin onto the house." };
  }
  return {
    id: 'location',
    label,
    outcome: 'not_run',
    reason: location.school ? `We don't have ${location.school}'s location yet, so the distance wasn't checked.` : 'No campus chosen, so the distance wasn\'t checked.',
  };
}
