import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('maps', () => {
  it('falls back to OpenStreetMap without a Mapbox token', async () => {
    vi.stubEnv('NEXT_PUBLIC_MAPBOX_TOKEN', '');
    const { tileLayerProps, searchAddress } = await import('./maps');
    expect(tileLayerProps().url).toContain('openstreetmap.org');
    expect(await searchAddress('12 University Road, Akoka')).toEqual([]);
  });

  it('uses Mapbox tiles and searches Nigeria near a point with a token', async () => {
    vi.stubEnv('NEXT_PUBLIC_MAPBOX_TOKEN', 'pk.test');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        features: [{ id: 'a', geometry: { coordinates: [3.39, 6.51] }, properties: { name: '12 University Road', place_formatted: 'Akoka, Lagos' } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const { tileLayerProps, searchAddress } = await import('./maps');
    expect(tileLayerProps()).toMatchObject({ tileSize: 512, zoomOffset: -1 });
    expect(tileLayerProps().url).toContain('api.mapbox.com/styles/v1/mapbox/streets-v12');
    const results = await searchAddress('12 University Road', { near: { lat: 6.5, lng: 3.4 } });
    expect(results).toEqual([{ id: 'a', name: '12 University Road', detail: 'Akoka, Lagos', lat: 6.51, lng: 3.39 }]);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.searchParams.get('country')).toBe('ng');
    expect(url.searchParams.get('proximity')).toBe('3.4,6.5');
  });

  it('ignores searches shorter than three characters', async () => {
    vi.stubEnv('NEXT_PUBLIC_MAPBOX_TOKEN', 'pk.test');
    const { searchAddress } = await import('./maps');
    expect(await searchAddress('ab')).toEqual([]);
  });
});
