import { describe, expect, it } from 'vitest';
import { generateLeaseText, LeaseData, signLease } from '@/lib/lease';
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

describe('lease names and signatures', () => {
    const landlord = { name: 'Grace Okafor', legalName: 'Grace N. Okafor' } as UserWithContact;
    const tenant = { name: 'Ngozi Eze' } as UserWithContact;
    const property = {
        id: 'p', price: 540000, currency: 'NGN', rentPeriod: 'year', cautionFee: 50000, leaseMonths: 12,
        location: { address: '14 Ogbogoro Road', city: 'Choba', state: 'Rivers', country: 'Nigeria', zip: '' },
        amenities: ['Borehole'], rules: ['No smoking indoors', 'Quiet hours 10pm to 6am, weekdays'],
    } as unknown as Property;

    it('fills names and Nigerian rent terms into the starting template', async () => {
        const { generateLeaseTextForTemplate } = await import('@/app/landlord/properties/new/utils');
        const text = generateLeaseText(generateLeaseTextForTemplate(), { landlord, tenant, property });
        expect(text).not.toMatch(/Nill|\{\{/);
        expect(text).toContain('Landlord: Grace N. Okafor');
        expect(text).toContain('Tenant: Ngozi Eze');
        expect(text).toContain('₦540,000 a year, paid in full before the Tenant moves in');
        expect(text).toContain('caution fee of ₦50,000');
        expect(text).toContain('- Quiet hours 10pm to 6am, weekdays');
    });

    it('offers monthly instalments in the lease when the landlord accepts them', () => {
        const withInstalments = { ...property, price: 960000, monthlyInstalments: true } as Property;
        const text = generateLeaseText('The rent is {{RENT}}, {{RENT_DUE}}.', { landlord, tenant, property: withInstalments });
        expect(text).toContain('₦960,000 a year, paid in full before the Tenant moves in');
        expect(text).toContain('in monthly instalments of ₦80,000 (one twelfth of the yearly rent), each paid before the month it covers.');
        const uneven = generateLeaseText('{{RENT_DUE}}', { landlord, tenant, property: { ...withInstalments, price: 650000 } as Property });
        expect(uneven).toContain('monthly instalments of ₦54,166.67 (one twelfth of the yearly rent, rounded up)');
        // Off by default: yearly rent stays paid in full.
        expect(generateLeaseText('{{RENT_DUE}}', { landlord, tenant, property })).not.toContain('instalments');
    });

    it('upgrades old "Nill" templates', () => {
        const old = 'Landlord: Nill\nTenant: Nill\n\nLandlord: Nill\nDate: Nill\n\nTenant: Nill\nDate: Nill';
        const text = generateLeaseText(old, { landlord, tenant, property });
        expect(text).not.toContain('Nill');
        expect(text).toContain('Landlord signature: not signed yet');
    });

    it('records each signature once', () => {
        const when = new Date('2027-01-02T10:00:00Z');
        let text = 'Landlord signature: not signed yet\nTenant signature: not signed yet';
        text = signLease(text, 'Landlord', 'Grace N. Okafor', when);
        text = signLease(text, 'Tenant', 'Ngozi Eze', when);
        expect(text).toBe(
            'Landlord signature: signed electronically by Grace N. Okafor on January 2nd, 2027\nTenant signature: signed electronically by Ngozi Eze on January 2nd, 2027',
        );
    });
});

describe("joint tenants", () => {
  it("names both tenants and adds a line for the co-tenant to sign", async () => {
    const { generateLeaseText, signatureLine } = await import("./lease");
    const template = `Landlord: {{LANDLORD_NAME}}\nTenant: {{TENANT_NAME}}\n\n${signatureLine("Landlord")}\n${signatureLine("Tenant")}`;
    const text = generateLeaseText(template, {
      landlord: { id: "l", name: "Grace Okafor" } as never,
      tenant: { id: "t", name: "Ngozi Eze" } as never,
      coTenant: { name: "Adaeze Obi" },
      property: { price: 300000, currency: "NGN", location: {}, rentPeriod: "year" } as never,
    });
    expect(text).toContain('Tenant: Ngozi Eze and Adaeze Obi (joint tenants, together "the Tenant")');
    expect(text).toContain("Co-tenant signature (Adaeze Obi): to be signed on the printed copy");
    expect(text.indexOf("Co-tenant signature")).toBeGreaterThan(text.indexOf(signatureLine("Tenant")));
  });
});

describe("unfilled placeholders", () => {
  it("leaves out placeholders it has no data for instead of showing {{BRACES}}", () => {
    const text = generateLeaseText("Landlord: {{LANDLORD_NAME}}\nAgent: {{MANAGING_AGENT}}\nAt {{PROPERTY_ADDRESS}}, {{PROPERTY_ZIP}}.", {
      landlord: { name: "Grace" } as UserWithContact,
      tenant: { name: "Ada" } as UserWithContact,
      property: { price: 1, currency: "NGN", location: { address: "12 Pedro Road", city: "", state: "", country: "", zip: "" }, amenities: [], rules: [] } as unknown as Property,
    });
    expect(text).not.toContain("{{");
    expect(text).toContain("Landlord: Grace");
    expect(text).toContain("At 12 Pedro Road.");
  });
});
