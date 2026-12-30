import { describe, expect, it } from 'vitest';
import { NIGERIAN_UNIVERSITIES, schoolMatches } from './nigerian-universities';

const find = (q: string) => NIGERIAN_UNIVERSITIES.filter((s) => schoolMatches(s, q)).map((s) => s.name);

describe('schoolMatches', () => {
  it('finds UNILAG by name, abbreviation, area and any case', () => {
    for (const q of ['University of Lagos', 'lagos', 'UNILAG', 'unilag', 'Akoka']) expect(find(q)).toContain('University of Lagos');
  });
  it('finds UNIPORT by abbreviation, city and partial words', () => {
    for (const q of ['uniport', 'Port Harcourt', 'choba', 'univ port']) expect(find(q)).toContain('University of Port Harcourt');
  });
  it('ignores punctuation and matches everything when empty', () => {
    expect(find('nigeria nsukka')).toContain('University of Nigeria, Nsukka');
    expect(find('')).toHaveLength(NIGERIAN_UNIVERSITIES.length);
  });
  it('has no duplicate names', () => {
    const names = NIGERIAN_UNIVERSITIES.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
