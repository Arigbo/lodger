/**
 * "Report this listing" (docs/listing-verification.md §5). Reports go to the
 * server-only `reports` collection through POST /api/reports (rate limited)
 * and appear in lodger-admin's review queue. lodger-admin keeps a copy of
 * these reasons: keep them in sync.
 */
export const LISTING_REPORT_REASONS = [
  { value: 'fake', label: 'Fake listing' },
  { value: 'already_let', label: 'Already let' },
  { value: 'money_before_viewing', label: 'Asked for money before viewing' },
  { value: 'wrong_photos', label: 'Wrong photos' },
  { value: 'other', label: 'Other' },
] as const;

export type ListingReportReason = (typeof LISTING_REPORT_REASONS)[number]['value'];

export const MAX_REPORT_NOTE = 1000;

export const isListingReportReason = (value: unknown): value is ListingReportReason =>
  LISTING_REPORT_REASONS.some((r) => r.value === value);

export type ListingReport = {
  id: string;
  propertyId: string;
  propertyTitle: string;
  landlordId: string;
  reporterId: string;
  reason: ListingReportReason;
  note: string;
  /** Where the student reported from. */
  source: 'listing' | 'chat';
  status: 'pending' | 'dismissed' | 'upheld';
  createdAt: string;
};
