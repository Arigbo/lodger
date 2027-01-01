/**
 * Usual rent ranges for student homes, in naira, used by the publish gate's
 * price check (src/lib/listing-checks/price.ts). A rent outside its range is
 * not rejected: the listing goes to a person for review, who approves it if
 * the price is right. Widen a range here when reviewers keep approving
 * outliers; the most specific match wins (school, then city or state, then
 * the national default).
 *
 * Figures are rough starting points for self-contains, rooms and small flats
 * near campus (2026), deliberately wide: they exist to catch bait prices
 * (₦5,000 a year) and typos (₦50m), not to judge fair rent.
 */
export type RentRange = { min: number; max: number };
export type PeriodRanges = { year: RentRange; month: RentRange };

export const NATIONAL_NGN_RANGES: PeriodRanges = {
  year: { min: 60_000, max: 6_000_000 },
  month: { min: 8_000, max: 600_000 },
};

/** By city or state name, lower case. */
export const AREA_NGN_RANGES: Record<string, PeriodRanges> = {
  lagos: { year: { min: 120_000, max: 10_000_000 }, month: { min: 15_000, max: 1_000_000 } },
  abuja: { year: { min: 150_000, max: 12_000_000 }, month: { min: 20_000, max: 1_200_000 } },
  'port harcourt': { year: { min: 100_000, max: 8_000_000 }, month: { min: 12_000, max: 800_000 } },
  rivers: { year: { min: 100_000, max: 8_000_000 }, month: { min: 12_000, max: 800_000 } },
  ibadan: { year: { min: 60_000, max: 5_000_000 }, month: { min: 8_000, max: 500_000 } },
  enugu: { year: { min: 60_000, max: 5_000_000 }, month: { min: 8_000, max: 500_000 } },
};

/** By school name, exactly as in src/data (the campus the landlord chose). */
export const SCHOOL_NGN_RANGES: Record<string, PeriodRanges> = {
  'University of Lagos': { year: { min: 150_000, max: 10_000_000 }, month: { min: 20_000, max: 1_000_000 } },
  'Yaba College of Technology': { year: { min: 120_000, max: 8_000_000 }, month: { min: 15_000, max: 800_000 } },
  'University of Nigeria, Nsukka': { year: { min: 40_000, max: 3_000_000 }, month: { min: 5_000, max: 300_000 } },
  'Obafemi Awolowo University': { year: { min: 40_000, max: 3_000_000 }, month: { min: 5_000, max: 300_000 } },
};
