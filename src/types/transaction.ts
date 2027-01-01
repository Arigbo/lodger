export type Transaction = {
    id: string;
    landlordId: string;
    tenantId: string;
    propertyId: string;
    amount: number;
    currency: string;
    date: string; // YYYY-MM-DD
    type: 'Rent' | 'Deposit' | 'Late Fee' | 'Other' | 'Lease Activation';
    status: 'Completed' | 'Pending' | 'Failed' | 'Pending Verification';
    paymentMethod?: string;
    paymentIntentId?: string;
    /** Paystack payment reference. */
    paymentReference?: string;
    leaseId?: string;
    /** Lodger's fee and the landlord's share of an online payment. */
    platformFee?: number;
    landlordShare?: number;
    months?: number;
    // Backward compatibility
    /** Legacy field name used by older offline-payment records. */
    method?: string;
    monthsPaid?: number;
};
