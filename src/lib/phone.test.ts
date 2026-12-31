import { describe, expect, it } from 'vitest';
import { isValidPhone } from './phone';

describe('isValidPhone', () => {
  it.each(['0803 123 4567', '08031234567', '0803-123-4567', '0701 234 5678', '0915 555 0101', '+234 803 123 4567', '+2348031234567', '2348031234567', '(0803) 123 4567'])(
    'accepts the Nigerian number %s',
    (phone) => expect(isValidPhone(phone)).toBe(true),
  );

  it.each(['+233 24 123 4567', '+44 7700 900123', '+1 415 555 0101'])('accepts the international number %s', (phone) => {
    expect(isValidPhone(phone)).toBe(true);
  });

  it.each(['', '   ', '12345', '(123) 456-7890', '0803 123 456', '0603 123 4567', '+234 603 123 4567', '+234 803 123 45678', 'call me'])(
    'rejects %j',
    (phone) => expect(isValidPhone(phone)).toBe(false),
  );
});
