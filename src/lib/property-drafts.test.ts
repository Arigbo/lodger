import { describe, expect, it } from 'vitest';
import { draftProgress, draftValuesFromProperty, stripTitleSuffix, toDraftValues } from './property-drafts';
import type { Property } from '@/types';

describe('property drafts', () => {
  it('drops file fields and undefined values', () => {
    const values = toDraftValues({
      title: 'Cosy room',
      price: 500,
      school: undefined,
      kitchenImage: { length: 1 } as unknown as FileList,
      propertyVideo: null,
    });
    expect(values).toEqual({ title: 'Cosy room', price: 500 });
  });

  it('computes progress from the step reached', () => {
    expect(draftProgress({ step: 1 }, 7)).toBe(0);
    expect(draftProgress({ step: 4 }, 7)).toBe(43);
    expect(draftProgress({ step: 8 }, 7)).toBe(100);
  });
});

describe('stripTitleSuffix', () => {
  it('removes a trailing room number in brackets', () => {
    expect(stripTitleSuffix('Self-contain room near UNIPORT, Choba (Room 3)')).toBe('Self-contain room near UNIPORT, Choba');
  });

  it('removes a trailing "- Room 3"', () => {
    expect(stripTitleSuffix('Emeka Lodge - Room 4')).toBe('Emeka Lodge');
  });

  it('leaves titles without a suffix alone', () => {
    expect(stripTitleSuffix('Self contain near UNILAG gate, Akoka')).toBe('Self contain near UNILAG gate, Akoka');
  });

  it('never returns an empty title', () => {
    expect(stripTitleSuffix('(Room 3)')).toBe('(Room 3)');
  });
});

describe('draftValuesFromProperty', () => {
  const property = {
    id: 'p1',
    landlordId: 'u1',
    title: 'Self-contain room near UNIPORT, Choba (Room 3)',
    description: 'Clean room.',
    price: 45000,
    currency: 'NGN',
    type: 'Self Contain',
    rentPeriod: 'month',
    cautionFee: 20000,
    leaseMonths: 12,
    location: { address: 'Off East-West Road, Choba', city: 'Port Harcourt', state: 'Rivers', country: 'Nigeria', zip: '', lat: 4.9, lng: 6.9, school: 'University of Port Harcourt' },
    bedrooms: 1,
    bathrooms: 1,
    area: 0,
    amenities: ['Borehole water'],
    images: ['https://x/1.jpg', 'https://x/2.jpg', 'https://x/3.jpg'],
    videos: ['https://x/v.mp4'],
    status: 'available',
    rules: ['No parties', 'Visitors leave by 9pm'],
    leaseTemplate: 'TENANCY AGREEMENT',
  } as Property;

  it('copies everything except photos, video and the title suffix', () => {
    const values = draftValuesFromProperty(property);
    expect(values.title).toBe('Self-contain room near UNIPORT, Choba');
    expect(values).toMatchObject({
      price: 45000,
      rentPeriod: 'month',
      cautionFee: 20000,
      address: 'Off East-West Road, Choba',
      school: 'University of Port Harcourt',
      lat: 4.9,
      amenities: ['Borehole water'],
      rules: 'No parties\nVisitors leave by 9pm',
      leaseTemplate: 'TENANCY AGREEMENT',
    });
    expect(JSON.stringify(values)).not.toContain('https://x/');
  });

  it('copies whether yearly rent may be paid in monthly instalments', () => {
    expect(draftValuesFromProperty({ ...property, rentPeriod: 'year', monthlyInstalments: true }).monthlyInstalments).toBe(true);
    expect(draftValuesFromProperty({ ...property, rentPeriod: 'year' }).monthlyInstalments).toBe(false);
    expect(draftValuesFromProperty({ ...property, rentPeriod: 'month', monthlyInstalments: true }).monthlyInstalments).toBe(false);
  });

  it('makes the landlord choose the rent period when the original had none', () => {
    expect(draftValuesFromProperty({ ...property, rentPeriod: undefined }).rentPeriod).toBeUndefined();
  });
});
