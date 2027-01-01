import {
  BellRing,
  CreditCard,
  FileSignature,
  Flag,
  Heart,
  Home,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  Search,
  Send,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { feeExample, feeLabel, feePercent, feeSummary, hasPlatformFee } from "@/lib/platform-fee";

const rate = siteConfig.platformCommissionRate;

/** Lodger's service fee on rent paid through the platform, e.g. 20; 0 during launch. */
export const commissionPercent = feePercent(rate);
/** "No Lodger fee during launch. Landlords receive the full rent." or the fee sentence once there is one. */
export const feeSentence = feeSummary(rate);
/** "No fee during launch" or "20% service fee", for price lists. */
export const feeShortLabel = feeLabel(rate);
const chargesFee = hasPlatformFee(rate);

/**
 * Marketing copy shared by the home, how-it-works, landlords and FAQ pages, so
 * every page describes the product the same way. Keep claims to what the app
 * actually does.
 */

export type Step = {
  title: string;
  body: string;
  icon: LucideIcon;
  detail: string[];
  /** Illustrative photo for the step (public/images/marketing). */
  image: string;
  imageAlt: string;
};

export const studentSteps: Step[] = [
  {
    title: "Find a home",
    body: "Search by school, area or budget. Every listing shows photos of the rooms, the rent and exactly where it is on a map.",
    icon: Search,
    detail: ["Filter by price, rooms and amenities", "Save homes to a shortlist", "Message the landlord with questions"],
    image: "/images/marketing/student-sofa.webp",
    imageAlt: "A young woman browsing on her laptop at home",
  },
  {
    title: "Send a request",
    body: "Like a place? Tell the landlord a bit about yourself. Requesting is free, and you can request a few homes while you decide.",
    icon: Send,
    detail: ["Your profile goes with the request", "Track every request in one place", "Get notified the moment they reply"],
    image: "/images/marketing/student-laptop.webp",
    imageAlt: "A student working on a laptop",
  },
  {
    title: "Sign the lease",
    body: "When the landlord says yes, the lease lands in your dashboard. Read every line, then sign on your phone. A friend renting with you signs a printed copy for now.",
    icon: FileSignature,
    detail: ["Read the full agreement before you sign", "Both signatures recorded with the date", "Download or print a copy any time"],
    image: "/images/marketing/student-writing.webp",
    imageAlt: "A young man writing at a desk",
  },
  {
    title: "Pay and move in",
    body: "Pay your first rent by card, or record a bank transfer for the landlord to confirm. Your tenancy starts as soon as it's paid.",
    icon: KeyRound,
    detail: ["Card payments through Stripe", "Every payment kept in your history", "Report repairs from your tenancy page"],
    image: "/images/marketing/friends-hangout.webp",
    imageAlt: "Friends laughing together on a sofa",
  },
];

export const landlordSteps: Step[] = [
  {
    title: "List your property",
    body: "Add photos, rent, rooms, amenities and house rules. Save a draft and come back whenever you like.",
    icon: Home,
    detail: ["Guided, step-by-step listing", "Drafts save as you go", "Generate a lease template from your details"],
    image: "/images/marketing/apartment-building.webp",
    imageAlt: "A modern apartment building",
  },
  {
    title: "Review requests",
    body: "Students send requests with their profile. Accept the one you want, decline the rest, or message them first.",
    icon: MessageSquare,
    detail: ["See each student's university and message", "Chat before you decide", "Everyone hears back automatically"],
    image: "/images/marketing/students-together.webp",
    imageAlt: "Two students looking at a screen together",
  },
  {
    title: "Sign the lease",
    body: "Accepting sends your lease to the student. Both of you sign online, and you each keep a copy.",
    icon: FileSignature,
    detail: ["Your template, filled in for each tenant", "Signatures recorded with the date", "No paperwork to chase"],
    image: "/images/marketing/agreement.webp",
    imageAlt: "Two women going over notes together",
  },
  {
    title: "Collect rent",
    body: chargesFee
      ? `Tenants pay by card through Stripe and you receive the rent minus Lodger's ${commissionPercent}% service fee, or they pay you directly by transfer and you confirm it.`
      : "Tenants pay by card through Stripe and you receive the full rent, or they pay you directly by transfer and you confirm it.",
    icon: Wallet,
    detail: ["Payouts to your own bank account", "Confirm bank transfers in one tap", "Payment history for every tenant"],
    image: "/images/marketing/apartment-block.webp",
    imageAlt: "A row of apartment blocks under a blue sky",
  },
];

export type Feature = { title: string; body: string; icon: LucideIcon };

export const studentFeatures: Feature[] = [
  { title: "Free for students", body: "Browsing, saving homes, messaging landlords and sending requests cost nothing.", icon: Heart },
  { title: "Talk before you commit", body: "Message landlords in the app and keep the whole conversation in one place.", icon: MessageSquare },
  { title: "Leases you sign online", body: "Read the full agreement and sign it from your phone. Download a copy any time.", icon: FileSignature },
  { title: "Rent, sorted", body: "Pay by card or record a bank transfer. Every payment is kept in your history.", icon: CreditCard },
  { title: "Repairs, tracked", body: "Report a problem from your tenancy page and follow it until it's fixed.", icon: Wrench },
  { title: "Speak up", body: "If something feels wrong, report the user in a couple of taps. Reports go straight to the Lodger team.", icon: Flag },
];

export const landlordFeatures: Feature[] = [
  {
    title: "Free to list",
    body: chargesFee
      ? `No listing fee. Lodger keeps ${commissionPercent}% of rent paid through the platform, shown when you set your price.`
      : `No listing fee. ${feeSentence}`,
    icon: Home,
  },
  { title: "Requests in one inbox", body: "Every request, with the student's profile and message, in one place.", icon: BellRing },
  { title: "Digital leases", body: "Write your lease once. It's filled in and sent for signature when you accept a tenant.", icon: FileSignature },
  { title: "Card or transfer", body: "Card rent is paid out to your bank via Stripe. Confirm direct transfers in one tap.", icon: Wallet },
  { title: "Maintenance board", body: "Tenants report repairs in the app. You see what's open and mark it fixed.", icon: Wrench },
  { title: "One dashboard", body: "Properties, tenants, leases, payments and messages, all in one place.", icon: LayoutDashboard },
];

export type Faq = { q: string; a: string; group: "Students" | "Landlords" | "Payments" | "Account" };

export const faqs: Faq[] = [
  { group: "Students", q: "Does Lodger cost anything for students?", a: "No. Browsing, saving homes, messaging landlords and sending rental requests are free, and there's no Lodger fee on top of the rent shown. You only pay rent once you've signed a lease." },
  { group: "Students", q: "Can I request more than one home?", a: "Yes. Send as many requests as you like while you decide. You'll get a notification when each landlord accepts or declines." },
  { group: "Students", q: "What happens after a landlord accepts my request?", a: "The lease appears in your dashboard. Read it, sign it online, then pay your first rent. Your tenancy starts once the payment is complete or confirmed." },
  { group: "Students", q: "Can I see a home before I commit?", a: "Message the landlord from the listing to ask questions or arrange a viewing. Nothing is binding until you sign the lease." },
  { group: "Students", q: "What if a landlord never replies to my request?", a: "Requests don't expire. A request stays open until the landlord accepts or declines it, or you withdraw it from My requests, which is free. If a landlord goes quiet, message them, or withdraw and request another home. If the home is let to someone else, we'll let you know." },
  { group: "Students", q: "Can I rent with a friend?", a: "Yes. When you request a home, tick \"I'm renting with a friend\" and add their name. You'll both be named on the lease as joint tenants and are both responsible for the whole rent. You sign in Lodger; for now your friend signs a printed copy of the lease, because they can't sign in the app yet." },
  { group: "Students", q: "How do I report a repair?", a: "Open your tenancy page and choose Report an issue. Your landlord is notified, and you can follow the status until it's fixed." },
  { group: "Landlords", q: "How much does it cost to list a property?", a: chargesFee
      ? `Listing is free. When rent is paid through Lodger, Lodger keeps ${commissionPercent}% as its service fee and you receive the rest; you'll see this when you set your price. Payments a tenant makes to you directly and records as offline go straight to you.`
      : "Listing is free, and there's no Lodger fee during launch: you receive the full rent, whether the tenant pays by card through Lodger or pays you directly by transfer." },
  { group: "Landlords", q: "Do I need a lease template?", a: "Yes, you need one before you can accept a request. You can write your own or generate one from your listing's details, then edit it." },
  { group: "Landlords", q: "Can I choose my tenant?", a: "Always. You see each student's profile and message, can chat with them first, and accept only the request you want." },
  { group: "Landlords", q: "Can I edit a listing after publishing it?", a: "Yes, any time. Changes to the rent or rules apply to new leases; leases that are already signed keep the terms they were signed with." },
  { group: "Payments", q: "How does rent payment work?", a: `Tenants can pay by card through Stripe, which pays the landlord out to their bank (${chargesFee ? `less Lodger's ${commissionPercent}% service fee: ` : "no Lodger fee during launch: "}${feeExample(rate)}), or pay the landlord directly by bank transfer and record it in Lodger for the landlord to confirm. Students never pay an extra Lodger fee on top of the rent shown.` },
  { group: "Payments", q: "Do I have to pay yearly rent all at once?", a: "It depends on the home. Each landlord chooses whether rent is paid by the month or by the year, and the listing shows which. On a yearly home, the landlord can also accept monthly instalments; the listing then says so, and you can pay one twelfth of the yearly rent each month (1 to 12 months at a time, never past the end of your lease) or the whole year at once. Each instalment is rounded up to the nearest kobo when the rent doesn't divide evenly by 12. If a yearly listing doesn't say it accepts monthly instalments, the rent is paid by the year." },
  { group: "Payments", q: "Is it safe to pay through Lodger?", a: "Card payments are processed by Stripe; Lodger never sees or stores card numbers. Never send money to anyone before you've signed a lease in Lodger." },
  { group: "Account", q: "How do I delete my account?", a: "Go to Settings and choose Delete account. You can't delete an account while a lease is still open, so finish or end your tenancies first." },
  { group: "Account", q: "I forgot my password. What do I do?", a: "Choose Forgot password on the sign-in page and we'll email you a link to set a new one." },
];

export const support = {
  email: siteConfig.supportEmail,
  whatsapp: siteConfig.supportWhatsApp,
  phone: siteConfig.supportPhone,
};

/** Named sets, so server pages can pick content without passing icon components to the client. */
export const stepSets = { students: studentSteps, landlords: landlordSteps } as const;
export const featureSets = { students: studentFeatures, landlords: landlordFeatures } as const;
export type ContentSet = keyof typeof stepSets;
