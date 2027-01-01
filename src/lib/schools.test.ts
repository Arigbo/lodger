import { describe, expect, it } from 'vitest';
import { NIGERIAN_UNIVERSITIES } from '@/data/nigerian-universities';
import { sameState, schoolsInStateFirst } from './schools';

describe('sameState', () => {
  it('ignores case and a trailing "State"', () => {
    expect(sameState('Lagos', 'lagos state')).toBe(true);
    expect(sameState('Rivers', 'Lagos')).toBe(false);
  });

  it('treats the FCT names as one state', () => {
    expect(sameState('Abuja Federal Capital Territory', 'FCT')).toBe(true);
  });

  it('never matches an empty state', () => {
    expect(sameState('', '')).toBe(false);
    expect(sameState(undefined, 'Lagos')).toBe(false);
  });
});

describe('schoolsInStateFirst', () => {
  it('lists schools in the chosen state first, keeping every school', () => {
    const ordered = schoolsInStateFirst(NIGERIAN_UNIVERSITIES, 'Rivers');
    expect(ordered).toHaveLength(NIGERIAN_UNIVERSITIES.length);
    const firstOther = ordered.findIndex((u) => u.state !== 'Rivers');
    expect(ordered.slice(0, firstOther).map((u) => u.short)).toEqual(['UNIPORT', 'RSU', 'IAUE']);
    expect(ordered.slice(firstOther).every((u) => u.state !== 'Rivers')).toBe(true);
  });

  it('keeps the original order without a state', () => {
    expect(schoolsInStateFirst(NIGERIAN_UNIVERSITIES, undefined)).toEqual(NIGERIAN_UNIVERSITIES);
  });
});
