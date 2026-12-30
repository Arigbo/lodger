import { MOCK_RATES } from '@/app/landlord/properties/[id]/edit/edit-constants';

export const convertPrice = (
  currentPrice: number,
  fromCurrency: string,
  toCurrency: string
): number => {
  const rateFrom = MOCK_RATES[fromCurrency] || 1;
  const rateTo = MOCK_RATES[toCurrency] || 1;
  
  // Price in base (USD) * rateTo / rateFrom
  return Math.round((currentPrice / rateFrom) * rateTo);
};

/** One rule per line. Commas stay inside a rule ("Quiet hours 10pm-6am, weekdays"). */
export const parseRules = (rulesString: string): string[] =>
  (rulesString || '')
    .split(/\r?\n/)
    .map((r) => r.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
