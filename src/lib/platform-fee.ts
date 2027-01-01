/**
 * Copy about Lodger's fee on rent paid through the platform, derived from one
 * rate (siteConfig.platformCommissionRate). With a rate of 0 every page says
 * there is no fee during launch; turning a fee on later is a one-line change
 * to that setting, and all of this copy follows it.
 */

/** 0.2 → 20; bad or negative input → 0. */
export function feePercent(rate: number): number {
  return Number.isFinite(rate) && rate > 0 ? Math.round(rate * 100) : 0;
}

/** Whether Lodger currently takes a share of rent paid through the platform. */
export const hasPlatformFee = (rate: number) => feePercent(rate) > 0;

/** One plain sentence for landlords, e.g. on pricing pages and in the FAQ. */
export function feeSummary(rate: number): string {
  return hasPlatformFee(rate)
    ? `Lodger keeps ${feePercent(rate)}% of rent paid through the platform as its service fee, and the landlord receives the rest.`
    : 'No Lodger fee during launch. Landlords receive the full rent.';
}

/** Short label for a price list, e.g. "20% service fee" or "No fee during launch". */
export function feeLabel(rate: number): string {
  return hasPlatformFee(rate) ? `${feePercent(rate)}% service fee` : 'No fee during launch';
}

/**
 * A worked example on a sample rent, e.g. "on ₦50,000 of rent, the landlord
 * receives ₦40,000 and Lodger keeps ₦10,000", or, with no fee, "on ₦50,000
 * of rent, the landlord receives the full ₦50,000".
 */
export function feeExample(rate: number, rent = 50_000): string {
  const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;
  const fee = hasPlatformFee(rate) ? Math.round(rent * rate) : 0;
  return fee > 0
    ? `on ${naira(rent)} of rent, the landlord receives ${naira(rent - fee)} and Lodger keeps ${naira(fee)}`
    : `on ${naira(rent)} of rent, the landlord receives the full ${naira(rent)}`;
}
