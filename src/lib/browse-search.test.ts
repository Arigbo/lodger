import { describe, expect, it } from 'vitest';
import { browseSearchHref, browseSearchQuery, filtersFromParams, searchKeyOf, sortFromParams } from './browse-search';

describe('browse search links', () => {
  it('round-trips a search through the address', () => {
    const href = browseSearchHref('Akoka', { school: 'University of Lagos', price: 300000, propertyType: 'Self Contain' }, { notify: '1' });
    expect(href.startsWith('/student/properties?')).toBe(true);
    const params = new URL(href, 'https://lodger.test').searchParams;
    expect(params.get('q')).toBe('Akoka');
    expect(params.get('notify')).toBe('1');
    expect(filtersFromParams(params)).toMatchObject({ school: 'University of Lagos', price: 300000, propertyType: 'Self Contain' });
  });

  it('leaves out empty and "any" filters, and ignores bad prices', () => {
    expect(browseSearchHref('', { propertyType: 'any' })).toBe('/student/properties');
    const params = new URLSearchParams('maxPrice=-5&school=');
    expect(filtersFromParams(params)).toMatchObject({ price: undefined, school: undefined });
  });

  it('keeps the search box text and sort in the address', () => {
    const qs = browseSearchQuery('UNILAG', { price: 70000 }, { sort: 'price-asc' });
    const params = new URLSearchParams(qs);
    expect(params.get('q')).toBe('UNILAG');
    expect(sortFromParams(params)).toBe('price-asc');
    expect(filtersFromParams(params).price).toBe(70000);
  });

  it('ignores unknown sorts', () => {
    expect(sortFromParams(new URLSearchParams('sort=cheapest'))).toBe('newest');
    expect(sortFromParams(new URLSearchParams(''))).toBe('newest');
  });

  it('compares addresses without the one-off notify flag', () => {
    expect(searchKeyOf('?q=Akoka&notify=1')).toBe(searchKeyOf('q=Akoka'));
    expect(searchKeyOf('?q=Akoka')).not.toBe(searchKeyOf('?q=Choba'));
  });
});
