/**
 * Phone numbers as Nigerian students and landlords type them: "0803 123 4567",
 * "08031234567", "+234 803 123 4567" or "2348031234567". Numbers from other
 * countries are accepted in international form ("+233 24 123 4567").
 */

/** Shown as the placeholder wherever a phone number is asked for. */
export const PHONE_EXAMPLE = '0803 123 4567';

/** Spaces, dashes, dots and brackets people put between the digits. */
const SEPARATORS = /[\s\-().]/g;

/** Nigerian mobile numbers: 070x, 080x, 081x, 090x, 091x and so on, then 8 more digits. */
const NIGERIAN_LOCAL = /^0[789][01]\d{8}$/;
const NIGERIAN_INTERNATIONAL = /^\+?234[789][01]\d{8}$/;
/** Any other country, written with its code: 8 to 15 digits after a "+" (E.164). */
const INTERNATIONAL = /^\+[1-9]\d{7,14}$/;

/**
 * Whether `input` is a phone number we can use. An empty value is not valid;
 * forms that make the phone optional check for that themselves.
 */
export function isValidPhone(input: string | null | undefined): boolean {
  const compact = (input ?? '').trim().replace(SEPARATORS, '');
  if (!compact) return false;
  if (NIGERIAN_LOCAL.test(compact) || NIGERIAN_INTERNATIONAL.test(compact)) return true;
  // "+234..." that isn't a valid Nigerian number is wrong, not "another country".
  if (compact.startsWith('+234') || compact.startsWith('234')) return false;
  return INTERNATIONAL.test(compact);
}

export const PHONE_ERROR = `Enter a Nigerian number such as ${PHONE_EXAMPLE}, or include the country code (+234 803 123 4567).`;
