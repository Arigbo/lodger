export type UserRole = 'landlord' | 'student' | 'admin';

export type UserProfile = {
    id: string;
    name: string;
    email: string;
    profileImageUrl: string;
    role: UserRole;
    country?: string;
    state?: string;
    school?: string;
    city?: string;
    phone?: string;
    whatsappUrl?: string;
    twitterUrl?: string;
    bio?: string;
    legalName?: string;
    stripeAccountId?: string;
    /** Paystack subaccount that receives this landlord's share of rent (set by the server). */
    paystackSubaccountCode?: string;
    payoutAccount?: { bankName: string; accountName: string; last4: string; updatedAt?: string };
    /** Answer to "How did you hear about Lodger?" at sign-up. */
    referralSource?: string;
    referralDetail?: string;
    currency?: string;
    bookmarkedPropertyIds?: string[];
    avatarType?: 'photo' | 'avatar' | 'character';
    avatarValue?: string;
    stripeDetailsSubmitted?: boolean;
    stripeBannerDismissed?: boolean;
    banned?: boolean;
    createdAt?: string;
};

export type User = UserProfile;
