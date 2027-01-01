/**
 * Landlord verification (docs/listing-verification.md §4, Decisions 2): one
 * document showing ownership or authority plus a photo taken at the property,
 * checked by an admin in lodger-admin. Files are stored privately in
 * Cloudinary (type "private", folder lodger/verification/{uid}) and deleted
 * after the decision. lodger-admin keeps a copy of these labels.
 */
export const VERIFICATION_DOCUMENT_TYPES = [
  { value: 'utility_bill', label: 'Utility bill for the property (electricity, water or waste), in your name' },
  { value: 'ownership', label: 'Ownership paper (C of O, deed of assignment, survey or receipt of purchase)' },
  { value: 'tenancy', label: 'Tenancy or management agreement that lets you rent it out' },
  { value: 'caretaker_letter', label: "Caretaker's authority letter from the owner, with the owner's phone number" },
] as const;

export type VerificationDocumentType = (typeof VERIFICATION_DOCUMENT_TYPES)[number]['value'];

export const isVerificationDocumentType = (value: unknown): value is VerificationDocumentType =>
  VERIFICATION_DOCUMENT_TYPES.some((t) => t.value === value);

/** A privately stored file: never a public URL. */
export type PrivateFile = { publicId: string; resourceType: 'image' | 'raw'; format: string };

export type VerificationRequest = {
  id: string;
  userId: string;
  userName: string;
  documentType: VerificationDocumentType;
  /** Cleared (set to null) once the files are deleted after the decision. */
  document: PrivateFile | null;
  propertyPhoto: PrivateFile | null;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  decidedAt?: string;
  /** Shown to the landlord when rejected. */
  reason?: string;
};

/** Accepted upload formats (Cloudinary's reported `format`). */
export const VERIFICATION_FORMATS = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'pdf'] as const;
export const MAX_VERIFICATION_FILE_BYTES = 10 * 1024 * 1024;
