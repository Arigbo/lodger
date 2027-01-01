import * as z from 'zod';
import { PROPERTY_TYPE_VALUES } from '@/types/property-types';

export const editFormSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters.'),
  description: z.string().min(10, 'Description is required.'),
  price: z.coerce.number().positive('Price must be a positive number.'),
  currency: z.string().min(3, 'Currency is required.'),
  rentPeriod: z.enum(['month', 'year']).default('year'),
  // Yearly rent only: students may pay a twelfth of it each month instead.
  monthlyInstalments: z.boolean().default(false),
  cautionFee: z.coerce.number().min(0, "The caution fee can't be negative.").optional().or(z.literal('')),
  leaseMonths: z.coerce.number().int().min(1).max(60).default(12),
  // Older listings may have a type no longer offered (BHK, Mansion…): the landlord picks a current one.
  type: z.enum(PROPERTY_TYPE_VALUES, {
    errorMap: () => ({ message: 'Choose the property type.' }),
  }),
  address: z.string().min(5, 'Address is required.'),
  country: z.string().min(2, 'Country is required.'),
  city: z.string().min(2, 'City is required.'),
  state: z.string().min(2, 'State is required.'),
  zip: z.string().optional(),
  school: z.string().optional(),
  lat: z.coerce.number().optional().or(z.literal('')),
  lng: z.coerce.number().optional().or(z.literal('')),
  bedrooms: z.coerce.number().int().min(1, 'Must have at least 1 bedroom.'),
  bathrooms: z.coerce.number().int().min(1, 'Must have at least 1 bathroom.'),
  // Optional, as when listing: many landlords don't know the floor area.
  area: z.coerce.number().min(0, "Area can't be negative.").default(0),
  amenities: z.array(z.string()).default([]),
  rules: z.string().optional(),
  leaseTemplate: z.string().optional(),
});

export type EditFormValues = z.infer<typeof editFormSchema>;
