import { signatureLine } from '@/lib/lease';

/**
 * The starting lease template for a listing. Everything in {{DOUBLE_BRACES}}
 * is filled in from the listing, the landlord and the student when the lease
 * is sent, so later changes to the rent or rules are picked up. Landlords can
 * edit the wording freely.
 */
export function generateLeaseTextForTemplate(_propertyData?: unknown): string {
    return `TENANCY AGREEMENT

This agreement is made on {{DATE_TODAY}} between:

Landlord: {{LANDLORD_NAME}}
Tenant: {{TENANT_NAME}}

1. THE PROPERTY. The Landlord lets to the Tenant the property at:
   {{PROPERTY_ADDRESS}}, {{PROPERTY_CITY}}, {{PROPERTY_STATE}}.

2. TERM. The tenancy runs for {{LEASE_LENGTH}}, from {{LEASE_START_DATE}} to {{LEASE_END_DATE}}.

3. RENT. The rent is {{RENT}}, {{RENT_DUE}}.

4. CAUTION FEE. {{CAUTION_FEE}}

5. UTILITIES. The Tenant pays for electricity (including prepaid meter units), water and other services, unless they are listed below as included.

6. AMENITIES. The following are provided with the property: {{AMENITIES}}.

7. HOUSE RULES. The Tenant agrees to follow these rules:
{{RULES}}

8. REPAIRS. The Landlord keeps the structure, roof, plumbing and wiring in good repair. The Tenant keeps the room clean and pays for damage they or their visitors cause.

9. ENDING THE TENANCY. Either side may end the tenancy by giving at least one month's notice in writing.

10. SIGNATURES. By signing, both sides agree to these terms.

${signatureLine('Landlord')}
${signatureLine('Tenant')}`;
}
