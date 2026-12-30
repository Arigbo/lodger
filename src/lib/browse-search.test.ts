import { describe, expect, it } from 'vitest';
import { browseSearchHref, filtersFromParams } from './browse-search';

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
});
