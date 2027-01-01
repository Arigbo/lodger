import { describe, expect, it } from 'vitest';
import { caretAfterDigits, formatAmountInput, landlordPayout, parseAmountInput } from './money';

describe('formatAmountInput', () => {
  it('adds thousands separators', () => {
    expect(formatAmountInput(650000)).toBe('650,000');
    expect(formatAmountInput('1500000')).toBe('1,500,000');
    expect(formatAmountInput('45,000')).toBe('45,000');
  });

  it('keeps empty values empty and drops leading zeros', () => {
    expect(formatAmountInput('')).toBe('');
    expect(formatAmountInput(undefined)).toBe('');
    expect(formatAmountInput('007')).toBe('7');
    expect(formatAmountInput(0)).toBe('0');
  });
});

describe('parseAmountInput', () => {
  it('reads what landlords type, with or without commas and symbols', () => {
    expect(parseAmountInput('650,000')).toBe(650000);
    expect(parseAmountInput('₦ 45 000')).toBe(45000);
    expect(parseAmountInput('1,250.50')).toBe(1250.5);
  });

  it('returns "" when nothing is typed', () => {
    expect(parseAmountInput('')).toBe('');
    expect(parseAmountInput('abc')).toBe('');
  });
});

describe('caretAfterDigits', () => {
  it('finds the position after the nth digit, skipping commas', () => {
    expect(caretAfterDigits('650,000', 3)).toBe(3);
    expect(caretAfterDigits('650,000', 4)).toBe(5);
    expect(caretAfterDigits('650,000', 0)).toBe(0);
    expect(caretAfterDigits('650,000', 9)).toBe(7);
  });
});

describe('landlordPayout', () => {
  it('shows what the landlord receives after the platform fee', () => {
    expect(landlordPayout(650000, 0.2)).toEqual({ fee: 130000, receives: 520000 });
  });

  it('rounds to whole naira and ignores bad input', () => {
    expect(landlordPayout(45001, 0.2)).toEqual({ fee: 9000, receives: 36001 });
    expect(landlordPayout(Number.NaN, 0.2)).toEqual({ fee: 0, receives: 0 });
  });
});
