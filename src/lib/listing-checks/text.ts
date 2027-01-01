import type { CheckResult } from '@/lib/listing-moderation';

/**
 * Text checks on a listing's title, description and rules: contact details
 * that pull students off Lodger (a common scam pattern), scam wording, and a
 * fingerprint to spot the same text posted by different landlords.
 */

type ListingText = { title?: string; description?: string; rules?: string[] };

export function listingText({ title, description, rules }: ListingText): string {
  return [title, description, ...(rules ?? [])].filter(Boolean).join('\n');
}

/** Nigerian mobile numbers (080…, +234 80…, 234-80…), allowing spaces, dots and dashes between digits. */
const PHONE = /(?:\+?\s*234[\s.-]*|\b0)[789][01](?:[\s.-]*\d){8}\b/;
/** Any other run of 10+ digits, possibly split up ("0 8 0 3 …"). */
const LONG_DIGITS = /(?:\d[\s.-]?){10,}/;
const CONTACT_PATTERNS: { pattern: RegExp; what: string }[] = [
  { pattern: /\b(?:wa\.me|chat\.whatsapp\.com|api\.whatsapp\.com)\b/i, what: 'a WhatsApp link' },
  { pattern: /\bwhats\s*app\b|\bwhatsap\b|\bwatsapp\b/i, what: 'a WhatsApp contact' },
  { pattern: /\b(?:t\.me|telegram)\b/i, what: 'a Telegram contact' },
  { pattern: /[\w.+-]+@[\w-]+\.[\w.]{2,}/, what: 'an email address' },
  { pattern: /\b(?:call|text|sms|dm|reach|contact)\s+(?:me|us|the\s+agent|agent)\s+(?:on|at|via)\b/i, what: 'a request to contact you outside Lodger' },
];

/** Finds phone numbers, WhatsApp/Telegram links and emails in listing text. */
export function findContactLeaks(text: string): string[] {
  const found = new Set<string>();
  if (PHONE.test(text) || LONG_DIGITS.test(text)) found.add('a phone number');
  for (const { pattern, what } of CONTACT_PATTERNS) if (pattern.test(text)) found.add(what);
  return [...found];
}

export function checkContactLeaks(text: string): CheckResult {
  const leaks = findContactLeaks(text);
  return {
    id: 'contact',
    label: 'No contact details in the listing',
    outcome: leaks.length ? 'review' : 'pass',
    reason: leaks.length
      ? `The listing contains ${joinWords(leaks)}. Students contact you through Lodger chat, so remove contact details from the title, description and rules.`
      : '',
    detail: leaks.length ? { found: leaks } : undefined,
  };
}

/** Wording seen in rental scams: money before a viewing, deposits to "secure" a room, agent fees. */
const SCAM_PATTERNS: { pattern: RegExp; what: string }[] = [
  { pattern: /\bpay(?:ment)?\s+(?:\w+\s+){0,3}before\s+(?:the\s+)?(?:viewing|inspection|you\s+(?:view|see|inspect))/i, what: 'payment before viewing' },
  { pattern: /\b(?:inspection|viewing|view(?:ing)?|form)\s+fee\b|\bpay\s+to\s+(?:view|inspect|see)\b/i, what: 'a viewing or inspection fee' },
  { pattern: /\bdeposit\s+(?:\w+\s+){0,3}(?:to\s+)?(?:secure|reserve|hold|book)\b|\b(?:secure|reserve|hold|book)\s+(?:\w+\s+){0,3}with\s+(?:a\s+)?deposit\b/i, what: 'a deposit to secure the room' },
  { pattern: /\bsend\s+(?:\w+\s+){0,3}(?:deposit|money|payment)\b|\btransfer\s+(?:\w+\s+){0,3}(?:to\s+)?my\s+account\b/i, what: 'a request to send money directly' },
  { pattern: /\bagen(?:t|cy)\s*(?:'s\s*)?(?:fee|commission)s?\b|\bagreement\s+(?:and|&)\s+commission\b/i, what: 'an agent fee' },
  { pattern: /\b(?:western\s+union|moneygram|gift\s*cards?|bitcoin|crypto|usdt)\b/i, what: 'an unusual payment method' },
  { pattern: /\b(?:first\s+to\s+pay|pay\s+now\s+to|only\s+today|urgent(?:ly)?\s+(?:pay|payment))\b/i, what: 'pressure to pay quickly' },
];

export function findScamWording(text: string): string[] {
  return SCAM_PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ what }) => what);
}

export function checkScamWording(text: string): CheckResult {
  const found = findScamWording(text);
  return {
    id: 'scam',
    label: 'No risky payment wording',
    outcome: found.length ? 'review' : 'pass',
    reason: found.length
      ? `The listing mentions ${joinWords(found)}. On Lodger students pay only after signing the lease here; a reviewer will check this wording.`
      : '',
    detail: found.length ? { found } : undefined,
  };
}

/** Text fingerprints ignore case, punctuation, numbers and spacing. Shorter text is too generic to compare. */
export const MIN_FINGERPRINT_LENGTH = 80;

export function normaliseForFingerprint(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 53-bit string hash (cyrb53), as hex. Not cryptographic: it only has to match identical text. */
export function hashText(text: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

/** The description's fingerprint, or null when it is too short to say anything. */
export function textFingerprint(description: string | undefined): string | null {
  const normalised = normaliseForFingerprint(description ?? '');
  return normalised.length >= MIN_FINGERPRINT_LENGTH ? hashText(normalised) : null;
}

/** Compares a fingerprint's earlier uses: the same landlord reusing their own words is fine. */
export function checkDuplicateText(
  fingerprint: string | null,
  matches: { propertyId: string; landlordId: string }[],
  landlordId: string,
  propertyId: string,
): CheckResult {
  const label = 'Description not copied from another landlord';
  if (!fingerprint) return { id: 'duplicateText', label, outcome: 'pass', reason: '', detail: { skipped: 'description too short to compare' } };
  const others = matches.filter((m) => m.landlordId !== landlordId && m.propertyId !== propertyId);
  return {
    id: 'duplicateText',
    label,
    outcome: others.length ? 'review' : 'pass',
    reason: others.length ? "This description is word for word the same as another landlord's listing. Describe your own home in your own words." : '',
    detail: others.length ? { matches: others.slice(0, 5) } : undefined,
  };
}

function joinWords(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
