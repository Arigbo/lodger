/**
 * Central site configuration. Anything brand- or URL-related should be read
 * from here so metadata, sitemap, structured data and UI stay in sync.
 */
const rawUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://lodger-ancient.vercel.app';

export const siteConfig = {
  name: 'Lodger',
  shortName: 'Lodger',
  tagline: 'Student living, simplified',
  description:
    'Lodger helps university students find and rent homes near campus, sign leases online and pay rent in one place, and gives landlords one dashboard to list, let and get paid.',
  url: rawUrl.replace(/\/$/, ''),
  locale: 'en_NG',
  keywords: [
    'student housing',
    'student accommodation',
    'off-campus housing',
    'student apartments',
    'rooms near university',
    'hostel near campus',
    'rent for students',
    'list property for students',
  ],
  blogUrl: 'https://lodger-blog.vercel.app/',
  supportEmail: 'jesse.arigbo.aedeveloper@gmail.com',
  supportWhatsApp: 'https://wa.me/2348109432202',
  supportPhone: '08109432202',
  /**
   * Who runs Lodger, as named in the privacy policy and terms. Replace with the
   * CAC-registered company name, RC number and registered address once they exist.
   */
  legal: {
    entity: 'Lodger',
    address: 'Port Harcourt, Rivers State, Nigeria',
    /** Where privacy requests and complaints go. Must be an inbox the team reads. */
    privacyEmail: 'jesse.arigbo.aedeveloper@gmail.com',
    lastUpdated: 'January 1, 2027',
  },
  /**
   * Share of each card rent payment Lodger keeps (0.2 = 20%). 0 during launch:
   * landlords receive the full rent. Every page and the listing wizard derive
   * their fee copy from this (src/lib/platform-fee.ts), and card payments take
   * it as a Stripe application fee (src/app/api/create-payment-intent/route.ts).
   */
  platformCommissionRate: 0,
  themeColor: '#77773c',
  social: {
    twitter: '',
    instagram: '',
    github: '',
  },
} as const;

export type SiteConfig = typeof siteConfig;

/** Builds an absolute URL for the given path. */
export function absoluteUrl(path = '/'): string {
  return `${siteConfig.url}${path.startsWith('/') ? path : `/${path}`}`;
}
