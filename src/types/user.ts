export type UserRole = 'landlord' | 'student' | 'admin';

/**
 * The public profile at `users/{uid}`. Any signed-in user can read it (it is
 * shown in messages, rental requests, leases and listings), so it must never
 * hold contact, identity or payment details: those live in
 * {@link PrivateUserDetails}.
 */
export type UserProfile = {
    id: string;
    name: string;
    profileImageUrl: string;
    role: UserRole;
    country?: string;
    state?: string;
    school?: string;
    city?: string;
    whatsappUrl?: string;
    twitterUrl?: string;
    bio?: string;
    currency?: string;
    avatarType?: 'photo' | 'avatar' | 'character';
    avatarValue?: string;
    stripeBannerDismissed?: boolean;
    /** Set by the server once the landlord has a Stripe account, so tenants can be offered card payment. */
    acceptsCardPayments?: boolean;
    createdAt?: string;
    deleted?: boolean;
    deletedAt?: string;
};

/**
 * Private details at `users/{uid}/private/details`. Readable only by the
 * owner, admins and the server (Admin SDK). `banned`, `stripeAccountId` and
 * `stripeDetailsSubmitted` are written only by admins and the server.
 */
export type PrivateUserDetails = {
    email?: string;
    phone?: string;
    legalName?: string;
    stripeAccountId?: string;
    stripeDetailsSubmitted?: boolean;
    banned?: boolean;
    bookmarkedPropertyIds?: string[];
};

/** The signed-in user's own profile: the public profile merged with their private details. */
export type OwnUserProfile = UserProfile & PrivateUserDetails;

/** Contact details the server shares with the people a user is renting with. */
export type UserContactDetails = Pick<PrivateUserDetails, 'email' | 'phone' | 'legalName'>;

/** A public profile with whatever contact details the caller may see. */
export type UserWithContact = UserProfile & UserContactDetails;

export type User = UserProfile;
