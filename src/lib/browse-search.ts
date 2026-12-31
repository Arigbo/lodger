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

/** Sorts the browse page offers; anything else in `?sort=` is ignored. */
export const BROWSE_SORTS = ['newest', 'price-asc', 'price-desc', 'bedrooms-desc', 'area-desc'] as const;
export type BrowseSort = (typeof BROWSE_SORTS)[number];

/** The sort carried in a browse link (`?sort=price-asc`), or "newest". */
export function sortFromParams(params: Pick<URLSearchParams, 'get'>): BrowseSort {
  const sort = params.get('sort');
  return (BROWSE_SORTS as readonly string[]).includes(sort ?? '') ? (sort as BrowseSort) : 'newest';
}

/** `q=…&school=…&maxPrice=…`: a search as a query string, which `filtersFromParams` reads back. */
export function browseSearchQuery(query: string, filters: FilterState, extra: Record<string, string> = {}): string {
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
  return params.toString();
}

/** The student browse page with this search, which `filtersFromParams` reads back. */
export function browseSearchHref(query: string, filters: FilterState, extra: Record<string, string> = {}): string {
  const qs = browseSearchQuery(query, filters, extra);
  return `/student/properties${qs ? `?${qs}` : ''}`;
}

/**
 * The search part of the current address, without `notify` (a one-off
 * instruction, not part of the search), for comparing two addresses.
 */
export function searchKeyOf(search: string): string {
  const params = new URLSearchParams(search);
  params.delete('notify');
  return params.toString();
}
