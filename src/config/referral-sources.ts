/**
 * Answers to "How did you hear about Lodger?" at sign-up. The pilot uses them
 * to work out the cost of winning a student through each channel.
 */
export const REFERRAL_SOURCES = [
  { value: 'ambassador', label: 'A Lodger campus ambassador' },
  { value: 'whatsapp', label: 'A WhatsApp group or status' },
  { value: 'flyer', label: 'A flyer or poster' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'friend', label: 'A friend or classmate' },
  { value: 'landlord', label: 'My landlord or caretaker' },
  { value: 'search', label: 'Google or another search' },
  { value: 'other', label: 'Somewhere else' },
] as const;

export type ReferralSource = (typeof REFERRAL_SOURCES)[number]['value'];

export const REFERRAL_DETAIL_PROMPT: Partial<Record<ReferralSource, string>> = {
  ambassador: "Ambassador's name",
  other: 'Where? (optional)',
};

export function referralLabel(value: string): string {
  return REFERRAL_SOURCES.find((s) => s.value === value)?.label ?? value;
}
