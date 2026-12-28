import { describe, expect, it } from 'vitest';
import { generateLeaseText, LeaseData } from '@/lib/lease';
import type { UserWithContact, Property } from '@/types';

describe('generateLeaseText', () => {
    const landlord: Partial<UserWithContact> = {
        name: 'John Landlord',
        legalName: 'John A. Landlord',
    };

    const tenant: Partial<UserWithContact> = {
        name: 'Jane Student',
    };

    const property: Partial<Property> = {
        id: 'prop123',
        title: 'Luxury Apartment',
        price: 1500,
        currency: 'USD',
        location: {
            address: '123 Main St',
            city: 'London',
            state: 'Greater London',
            country: 'UK',
            zip: 'SW1A 1AA',
        },
        amenities: ['Wifi', 'Kitchen'],
        rules: ['No smoking'],
    };

    const data: LeaseData = {
        landlord: landlord as UserWithContact,
        tenant: tenant as UserWithContact,
        property: property as Property,
    };

    it('replaces all placeholders correctly', () => {
        const template = 'Agreement between {{LANDLORD_NAME}} and {{TENANT_NAME}} for {{PROPERTY_ADDRESS}} at {{MONTHLY_RENT}} per month.';
        const result = generateLeaseText(template, data);

        expect(result).toContain('John A. Landlord');
        expect(result).toContain('Jane Student');
        expect(result).toContain('123 Main St');
        expect(result).toContain('$1,500');
    });

    it('uses fallbacks for missing legal name', () => {
        const dataNoLegal = { ...data, landlord: { ...landlord, legalName: undefined } as UserWithContact };
        const template = 'Landlord: {{LANDLORD_NAME}}';
        const result = generateLeaseText(template, dataNoLegal);
        expect(result).toContain('John Landlord');
    });
});
