/**
 * HTTP security headers, including the Content-Security-Policy.
 *
 * The CSP is a static header (not nonce-based) so pages can stay statically
 * rendered / ISR-cached. Inline scripts are therefore allowed (Next.js needs
 * them for hydration), but every *external* origin is pinned below.
 *
 * Adding a third-party service? Add its origins here — the browser console
 * will show "Refused to … because it violates the Content Security Policy"
 * otherwise. Set CSP_REPORT_ONLY=true to switch to report-only mode while
 * debugging in production.
 */

import { firebaseConfig } from '../firebase/config';

const isDev = process.env.NODE_ENV !== 'production';
/**
 * Local Firebase emulators: in development, and in a production build made to
 * run against them (e.g. the AI tester copy in testing/ai-testers). Never set
 * NEXT_PUBLIC_USE_FIREBASE_EMULATORS for a real deployment.
 */
const usesEmulators = isDev || process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === 'true';
const firebaseAuthDomain = firebaseConfig.authDomain;

const directives: Record<string, string[]> = {
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    "'unsafe-inline'",
    ...(isDev ? ["'unsafe-eval'"] : []),
    'https://js.stripe.com',
    'https://*.js.stripe.com',
    'https://apis.google.com', // Firebase Auth (Google sign-in popup)
  ],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:', 'https:', ...(usesEmulators ? ['http://127.0.0.1:9199'] : [])], // listing/blog images may live on any HTTPS host
  'media-src': ["'self'", 'blob:', 'https:'],
  'font-src': ["'self'", 'data:'],
  'connect-src': [
    "'self'",
    'https://*.googleapis.com', // Firestore, Auth, Storage, Installations
    'https://api.stripe.com',
    'https://api.cloudinary.com', // signed media uploads (default provider)
    'https://maps.googleapis.com',
    'https://api.mapbox.com', // address search (map tiles load as images)
    ...(isDev ? ['ws:', 'wss:'] : []),
    ...(usesEmulators ? ['http://127.0.0.1:9099', 'http://127.0.0.1:8080', 'http://127.0.0.1:9199'] : []),
  ],
  'frame-src': [
    "'self'",
    'https://js.stripe.com',
    'https://*.js.stripe.com',
    'https://hooks.stripe.com',
    `https://${firebaseAuthDomain}`,
    'https://accounts.google.com',
    ...(usesEmulators ? ['http://127.0.0.1:9099'] : []),
  ],
  'worker-src': ["'self'", 'blob:'],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'self'"],
};

/**
 * Sites that may show the landing page (and only that page) in a frame.
 * The portfolio previews it live. Keep sign-in, payment and dashboard pages out
 * of frames: being framed by another site is how clickjacking works.
 */
export const LANDING_FRAME_ANCESTORS = ['https://arigbo-jesse.vercel.app'];

export function buildContentSecurityPolicy(extraFrameAncestors: string[] = []): string {
  const policy = Object.entries(directives).map(([name, values]) =>
    [name, ...values, ...(name === 'frame-ancestors' ? extraFrameAncestors : [])].join(' '),
  );
  // The emulators speak plain http, so don't upgrade requests when using them.
  if (!usesEmulators) policy.push('upgrade-insecure-requests');
  return policy.join('; ');
}

export function securityHeaders(extraFrameAncestors: string[] = []) {
  const reportOnly = process.env.CSP_REPORT_ONLY === 'true';
  const cspHeader = reportOnly ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
  // X-Frame-Options can't name another site, so it is left out where one is allowed and
  // frame-ancestors does the job. In report-only mode nothing else blocks framing: keep it.
  const allowsFraming = extraFrameAncestors.length > 0 && !reportOnly;

  return [
    { key: cspHeader, value: buildContentSecurityPolicy(extraFrameAncestors) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    ...(allowsFraming ? [] : [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }]),
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self), payment=(self "https://js.stripe.com")' },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' }, // keeps Google sign-in popups working
  ];
}
