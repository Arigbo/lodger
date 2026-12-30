/**
 * Map tiles and address search. With NEXT_PUBLIC_MAPBOX_TOKEN set (a public
 * `pk.` token, restricted to the site's URLs in the Mapbox dashboard) maps use
 * Mapbox Streets and landlords can search an address to drop the pin. Without
 * it, maps fall back to OpenStreetMap tiles and the search box is hidden.
 *
 * Mapbox's free tier covers 200,000 raster tile requests and 100,000 address
 * searches a month; a listing map loads about 4 to 8 tiles.
 */
export const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '';
export const hasMapbox = () => MAPBOX_TOKEN.startsWith('pk.');

/** Props for a react-leaflet <TileLayer>. */
export function tileLayerProps() {
  if (hasMapbox()) {
    return {
      url: `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/512/{z}/{x}/{y}@2x?access_token=${MAPBOX_TOKEN}`,
      attribution:
        '&copy; <a href="https://www.mapbox.com/about/maps/">Mapbox</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> <a href="https://www.mapbox.com/map-feedback/">Improve this map</a>',
      tileSize: 512,
      zoomOffset: -1,
      maxZoom: 20,
    };
  }
  return {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  };
}

export type AddressResult = { id: string; name: string; detail: string; lat: number; lng: number };

/**
 * Finds addresses and places in Nigeria with the Mapbox Geocoding API, nearest
 * to `near` first (e.g. the campus or city already chosen).
 */
export async function searchAddress(
  query: string,
  { near, signal }: { near?: { lat: number; lng: number }; signal?: AbortSignal } = {},
): Promise<AddressResult[]> {
  if (!hasMapbox() || query.trim().length < 3) return [];
  const params = new URLSearchParams({
    q: query.trim(),
    country: 'ng',
    limit: '5',
    language: 'en',
    access_token: MAPBOX_TOKEN,
  });
  if (near) params.set('proximity', `${near.lng},${near.lat}`);
  const response = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?${params}`, { signal });
  if (!response.ok) throw new Error(`Address search failed (${response.status})`);
  const data = (await response.json()) as {
    features?: { id: string; geometry: { coordinates: [number, number] }; properties: { name?: string; place_formatted?: string; full_address?: string } }[];
  };
  return (data.features ?? []).map((f) => ({
    id: f.id,
    name: f.properties.name || f.properties.full_address || 'Unnamed place',
    detail: f.properties.place_formatted || '',
    lng: f.geometry.coordinates[0],
    lat: f.geometry.coordinates[1],
  }));
}
