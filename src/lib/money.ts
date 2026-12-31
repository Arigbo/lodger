/**
 * Money helpers for price inputs: landlords type "650,000" and the form
 * keeps the number 650000.
 */

/** "650000" or 650000 → "650,000"; empty stays empty. Keeps up to 2 decimals. */
export function formatAmountInput(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const text = String(value).replace(/,/g, '');
  const [whole = '', fraction] = text.split('.');
  const digits = whole.replace(/\D/g, '');
  if (!digits && fraction === undefined) return '';
  const grouped = (digits.replace(/^0+(?=\d)/, '') || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === undefined ? grouped : `${grouped}.${fraction.replace(/\D/g, '').slice(0, 2)}`;
}

/** "₦650,000" → 650000; nothing typed → "" (so optional fields stay empty). */
export function parseAmountInput(text: string): number | '' {
  const cleaned = text.replace(/[^\d.]/g, '');
  if (!cleaned || cleaned === '.') return '';
  const [whole, ...rest] = cleaned.split('.');
  const number = Number(rest.length ? `${whole || '0'}.${rest.join('').slice(0, 2)}` : whole);
  return Number.isFinite(number) ? number : '';
}

/**
 * Where the caret goes in `formatted` so it sits after the same number of
 * digits as before reformatting (typing "6500000" mid-number doesn't jump).
 */
export function caretAfterDigits(formatted: string, digits: number): number {
  if (digits <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (/[\d.]/.test(formatted[i])) seen++;
    if (seen === digits) return i + 1;
  }
  return formatted.length;
}

/**
 * What a landlord keeps from a payment made through Lodger, after the
 * platform fee (siteConfig.platformCommissionRate). Rounded to whole units.
 */
export function landlordPayout(amount: number, commissionRate: number): { fee: number; receives: number } {
  const safe = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const fee = Math.round(safe * commissionRate);
  return { fee, receives: safe - fee };
}
