import type { FilterState } from '@/components/properties/search-filters';

/** Filters carried in a browse link (`?school=…&maxPrice=…`), e.g. coming back from sign up. */
export function filtersFromParams(params: Pick<URLSearchParams, 'get'>): FilterState {
  const text = (name: string) => params.get(name)?.trim().slice(0, 120) || undefined;
  const price = Number(params.get('maxPrice'));
  return {
    useCurrentLocation: false,
    amenities: [],
    school: text('school'),
    city: text('city'),
    state: text('state'),
    price: Number.isFinite(price) && price > 0 ? price : undefined,
    propertyType: text('type'),
  };
}

/** The student browse page with this search, which `filtersFromParams` reads back. */
export function browseSearchHref(query: string, filters: FilterState, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  const set = (name: string, value: string | number | undefined) => {
    if (value !== undefined && value !== '' && value !== 'any') params.set(name, String(value));
  };
  set('q', query.trim());
  set('school', filters.school);
  set('city', filters.city);
  set('state', filters.state);
  set('maxPrice', filters.price);
  set('type', filters.propertyType);
  Object.entries(extra).forEach(([name, value]) => set(name, value));
  const qs = params.toString();
  return `/student/properties${qs ? `?${qs}` : ''}`;
}
