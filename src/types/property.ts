import { PropertyType } from '@/types/property-types';
import type { ListingVerification, ModerationStatus } from '@/lib/listing-moderation';

export type Property = {
    id: string;
    title: string;
    description: string;
    price: number;
    currency: string;
    type: PropertyType;
    location: {
        address: string;
        country: string;
        city: string;
        state: string;
        zip: string;
        lat?: number | null; // null when the landlord set no pin
        lng?: number | null;
        school?: string;
    };
    bedrooms: number;
    bathrooms: number;
    area: number; // in sqft
    amenities: string[];
    images: string[];
    videos?: string[];
    landlordId: string;
    status: 'available' | 'occupied';
    rules: string[];
    currentTenantId?: string | null;
    leaseStartDate?: string | null; // YYYY-MM-DD
    leaseTemplate?: string;
    /** Set only by a Lodger admin after an in-person check of the home and landlord. */
    checkedAt?: string | null;
    checkedBy?: string | null;
    checkNote?: string | null;
    /** How rent is paid. Older listings have none and mean monthly. */
    rentPeriod?: 'month' | 'year';
    /** Refundable caution fee (security deposit), in the listing's currency. */
    cautionFee?: number | null;
    /** Length of the tenancy in months (12 when not set). */
    leaseMonths?: number | null;
    createdAt?: string;
    updatedAt?: string;
    /**
     * Set only by the publish gate and reviewers (server-only in
     * firestore.rules). Missing on listings from before the gate: they count
     * as live (see isListingLive in src/lib/listing-moderation.ts).
     */
    moderationStatus?: ModerationStatus;
    verification?: ListingVerification;
    /** When the landlord's ownership or authority was checked (the Verified landlord badge). Server-only. */
    landlordVerifiedAt?: string | null;
};

export type PropertyReview = {
    id: string;
    propertyId: string;
    tenantId: string;
    tenantName?: string;
    tenantImageUrl?: string;
    rating: number; // 1-5
    comment: string;
    reviewDate: string; // ISO 8601 date string
    tenancyStartDate?: string;
    tenancyEndDate?: string;
};

/** Amenities, most asked-about near Nigerian campuses first (the search filter shows the first six). */
export const amenities = [
  "Borehole water", "Generator or inverter", "Prepaid meter", "Wi-Fi", "Furnished", "Own toilet and bathroom",
  "Own kitchen", "Fenced and gated", "Security guard", "Parking Spot", "In-unit Laundry", "All Utilities Included",
  "Secure Entry", "Pet Friendly", "Rooftop Access", "Private Yard",
];
