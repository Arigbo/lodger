import { describe, expect, it } from 'vitest';
import { siteConfig } from '@/config/site';
import { landlordPayout } from './money';
import { feeExample, feeLabel, feePercent, feeSummary, hasPlatformFee } from './platform-fee';

describe('platform fee copy', () => {
  it('has no fee during launch', () => {
    expect(siteConfig.platformCommissionRate).toBe(0);
    expect(hasPlatformFee(siteConfig.platformCommissionRate)).toBe(false);
  });

  it('says landlords receive the full rent when the rate is 0', () => {
    expect(feePercent(0)).toBe(0);
    expect(feeSummary(0)).toBe('No Lodger fee during launch. Landlords receive the full rent.');
    expect(feeLabel(0)).toBe('No fee during launch');
    expect(feeExample(0)).toBe('on ₦50,000 of rent, the landlord receives the full ₦50,000');
    expect(landlordPayout(650000, 0)).toEqual({ fee: 0, receives: 650000 });
  });

  it('describes a fee once one is turned on', () => {
    expect(feePercent(0.2)).toBe(20);
    expect(feeSummary(0.2)).toContain('Lodger keeps 20%');
    expect(feeLabel(0.2)).toBe('20% service fee');
    expect(feeExample(0.2)).toBe('on ₦50,000 of rent, the landlord receives ₦40,000 and Lodger keeps ₦10,000');
  });

  it('treats bad or negative rates as no fee', () => {
    expect(feePercent(Number.NaN)).toBe(0);
    expect(feePercent(-0.1)).toBe(0);
    expect(feeLabel(-1)).toBe('No fee during launch');
  });
});
