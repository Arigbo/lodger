
import type { UserWithContact, Property, CoTenant } from '@/types';
import { formatPrice } from '@/lib/utils';
import { format, addMonths } from 'date-fns';
import { leaseLengthText, monthlyInstalment, rentPeriodOf, rentText } from '@/lib/rent';

/** Signature lines in lease templates; filled in when each side signs. */
export const UNSIGNED = 'not signed yet';
export const signatureLine = (role: 'Landlord' | 'Tenant') => `${role} signature: ${UNSIGNED}`;

/**
 * Older templates wrote "Nill" where names and signatures go. Turn those into
 * the current placeholders so nobody sees "Landlord: Nill".
 */
export function upgradeLegacyTemplate(template: string): string {
    return template
        .replace(/Landlord:\s*Nill\s*\n\s*Tenant:\s*Nill/, 'Landlord: {{LANDLORD_NAME}}\nTenant: {{TENANT_NAME}}')
        .replace(/Landlord:\s*Nill\s*\n\s*Date:\s*Nill/, signatureLine('Landlord'))
        .replace(/Tenant:\s*Nill\s*\n\s*Date:\s*Nill/, signatureLine('Tenant'));
}

/** Records one side's electronic signature in a generated lease. */
export function signLease(text: string, role: 'Landlord' | 'Tenant', name: string, when = new Date()): string {
    const stamp = `signed electronically by ${name} on ${format(when, 'MMMM do, yyyy')}`;
    const line = signatureLine(role);
    if (text.includes(line)) return text.replace(line, `${role} signature: ${stamp}`);
    // Leases generated from an older template.
    const legacy = new RegExp(`${role}:\\s*Nill(\\s*\\n\\s*Date:\\s*)Nill`);
    if (legacy.test(text)) return text.replace(legacy, `${role}: ${name}$1${format(when, 'MMMM do, yyyy')}`);
    return `${text}\n\n${role} signature: ${stamp}`;
}

/** The co-tenant's line: they aren't on Lodger, so they sign the printed copy. */
export const coTenantLine = (name: string) => `Co-tenant signature (${name}): to be signed on the printed copy`;

export interface LeaseData {
    landlord: UserWithContact;
    tenant: UserWithContact;
    /** A second tenant renting jointly with the first. */
    coTenant?: CoTenant | null;
    property: Property;
    startDate?: string;
    endDate?: string;
}

export function generateLeaseText(template: string, data: LeaseData): string {
    const { landlord, tenant, coTenant, property, startDate, endDate } = data;
    const tenantName = tenant.legalName || tenant.name || '[Tenant Name]';
    const coName = coTenant?.name?.trim();

    const leaseStartDate = startDate ? new Date(startDate) : new Date();
    const leaseEndDate = endDate ? new Date(endDate) : addMonths(leaseStartDate, property.leaseMonths || 12);
    const caution = property.cautionFee && property.cautionFee > 0 ? formatPrice(property.cautionFee, property.currency) : null;
    const instalment = monthlyInstalment(property);

    const replacements: Record<string, string> = {
        '{{LANDLORD_NAME}}': landlord.legalName || landlord.name || '[Landlord Name]',
        '{{TENANT_NAME}}': coName ? `${tenantName} and ${coName} (joint tenants, together "the Tenant")` : tenantName,
        '{{PROPERTY_ADDRESS}}': property.location.address || '[Address]',
        '{{PROPERTY_CITY}}': property.location.city || '[City]',
        '{{PROPERTY_STATE}}': property.location.state || '[State]',
        '{{PROPERTY_COUNTRY}}': property.location.country || '[Country]',
        '{{PROPERTY_ZIP}}': property.location.zip || '',
        '{{LEASE_START_DATE}}': format(leaseStartDate, 'MMMM do, yyyy'),
        '{{LEASE_END_DATE}}': format(leaseEndDate, 'MMMM do, yyyy'),
        '{{MONTHLY_RENT}}': formatPrice(property.price, property.currency),
        '{{RENT}}': rentText(property),
        '{{RENT_PERIOD}}': rentPeriodOf(property),
        '{{RENT_DUE}}': rentPeriodOf(property) !== 'year'
            ? 'due on the 1st day of each month'
            : instalment !== null
              ? `paid in full before the Tenant moves in and before the start of each further year of the tenancy, or, if the Tenant chooses, in monthly instalments of ${formatPrice(instalment, property.currency)} (one twelfth of the yearly rent${Math.round(instalment * 100) * 12 === Math.round(property.price * 100) ? '' : ', rounded up'}), each paid before the month it covers`
              : 'paid in full before the Tenant moves in, and before the start of each further year of the tenancy',
        '{{LEASE_LENGTH}}': leaseLengthText(property),
        '{{SECURITY_DEPOSIT}}': caution ?? 'None',
        '{{CAUTION_FEE}}': caution
            ? `The Tenant pays a refundable caution fee of ${caution} before moving in. The Landlord refunds it within 30 days of the Tenant moving out, less the reasonable cost of repairing any damage beyond normal wear and tear.`
            : 'No caution fee is charged.',
        '{{AMENITIES}}': (property.amenities || []).join(', ') || 'None listed',
        '{{RULES}}': (property.rules || []).map((r) => `- ${r}`).join('\n') || 'None',
        '{{DATE_TODAY}}': format(new Date(), 'MMMM do, yyyy'),
    };

    let result = upgradeLegacyTemplate(template);
    Object.entries(replacements).forEach(([placeholder, value]) => {
        // Escape special regex characters if any were in placeholders, though {{}} are fine
        const regex = new RegExp(placeholder, 'g');
        result = result.replace(regex, value);
    });

    // Anything still in {{BRACES}} has no data behind it: leave it out
    // rather than show students a placeholder.
    result = result.replace(/\{\{[A-Z0-9_]+\}\}/g, '').replace(/, (?=[,.\n])/g, '').replace(/[ \t]+\n/g, '\n');

    if (coName) {
        const line = signatureLine('Tenant');
        result = result.includes(line)
            ? result.replace(line, `${line}\n${coTenantLine(coName)}`)
            : `${result}\n\n${coTenantLine(coName)}`;
    }

    return result;
}
