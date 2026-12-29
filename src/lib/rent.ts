/**
 * Rent maths shared by the listing pages, the payment dialog and the payment
 * API. A listing's price is per `rentPeriod`: a month, or a year (the norm for
 * student housing near Nigerian campuses). Payments are always counted in
 * months so the tenancy schedule works the same for both.
 */
export type RentPeriod = 'month' | 'year';

export function rentPeriodOf(listing: { rentPeriod?: RentPeriod | null }): RentPeriod {
  return listing.rentPeriod === 'year' ? 'year' : 'month';
}

/** The short suffix shown after a price, e.g. "₦450,000/yr". */
export function rentSuffix(listing: { rentPeriod?: RentPeriod | null }): string {
  return rentPeriodOf(listing) === 'year' ? '/yr' : '/mo';
}

export type PaymentOption = { months: number; label: string };

/** What a tenant can pay at once: 1-12 months, or a full or half year. */
export function paymentOptions(period: RentPeriod): PaymentOption[] {
  if (period === 'year') {
    return [
      { months: 12, label: 'Full year' },
      { months: 6, label: 'Half year' },
    ];
  }
  return Array.from({ length: 12 }, (_, i) => ({ months: i + 1, label: `${i + 1} ${i === 0 ? 'month' : 'months'}` }));
}

export function isAllowedMonths(period: RentPeriod, months: number): boolean {
  return paymentOptions(period).some((o) => o.months === months);
}

/** The amount due for `months` of rent, rounded to the minor unit (kobo, cents). */
export function rentForMonths(price: number, period: RentPeriod, months: number): number {
  const raw = period === 'year' ? (price * months) / 12 : price * months;
  return Math.round(raw * 100) / 100;
}

/** Splits a payment into Lodger's fee and the landlord's share, in minor units. */
export function splitPayment(amountMinor: number, commissionRate: number) {
  const platformFeeMinor = Math.round(amountMinor * commissionRate);
  return { platformFeeMinor, landlordShareMinor: amountMinor - platformFeeMinor };
}
