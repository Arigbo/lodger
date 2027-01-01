import * as z from 'zod';
import { PROPERTY_TYPE_VALUES } from '@/types/property-types';

/**
 * The add-property wizard's fields. Photos and the video aren't form fields:
 * they upload as soon as they're chosen and are kept with the draft.
 */
export const formSchema = z.object({
    title: z.string().min(5, 'Title must be at least 5 characters.'),
    description: z.string().min(10, 'Description must be at least 10 characters.').optional().or(z.literal('')),
    price: z.coerce.number({ invalid_type_error: 'Enter the rent.' }).positive('Enter the rent.'),
    currency: z.string().min(3, 'Currency is required.'),
    // No default: landlords near campus quote both, so they must choose.
    rentPeriod: z.enum(['month', 'year'], {
        required_error: 'Choose whether the rent is per month or per year.',
        invalid_type_error: 'Choose whether the rent is per month or per year.',
    }),
    // Yearly rent only: students may pay a twelfth of it each month instead.
    monthlyInstalments: z.boolean().default(false),
    cautionFee: z.coerce.number().min(0, "The caution fee can't be negative.").optional().or(z.literal('')),
    leaseMonths: z.coerce.number().int().min(1).max(60).default(12),
    type: z.enum(PROPERTY_TYPE_VALUES, { errorMap: () => ({ message: 'Choose the property type.' }) }),
    address: z.string().min(5, 'Address is required.'),
    country: z.string().min(2, 'Country is required.'),
    city: z.string().min(2, 'City is required.'),
    state: z.string().min(2, 'State is required.'),
    zip: z.string().optional(),
    school: z.string().optional(),
    bedrooms: z.coerce.number().int().min(0, 'Bedrooms must be 0 or more.'),
    bathrooms: z.coerce.number().int().min(1, 'Must have at least 1 bathroom.'),
    amenities: z.array(z.string()).refine((value) => value.some((item) => item), {
        message: 'You have to select at least one amenity.',
    }),
    rules: z.string().optional(),
    leaseTemplate: z.string().min(100, 'Lease template must not be empty.'),
    lat: z.coerce.number().optional().or(z.literal('')),
    lng: z.coerce.number().optional().or(z.literal('')),
});

export type FormValues = z.infer<typeof formSchema>;
