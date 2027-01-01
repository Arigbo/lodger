import { NextResponse } from 'next/server';
import { getAdminDb } from '@/firebase/admin';
import { isVerificationDocumentType, VERIFICATION_FORMATS, MAX_VERIFICATION_FILE_BYTES, type PrivateFile, type VerificationRequest } from '@/lib/landlord-verification';
import { ApiError, readJson, requireProfile, requireUser, withApiHandler } from '@/lib/server/api';
import { getPrivateAsset } from '@/lib/server/cloudinary';
import { checkRateLimit, verificationRateLimit } from '@/lib/server/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * Creates a landlord's verification request (verificationRequests, readable
 * by its owner and admins; written only here and in lodger-admin). The files
 * must already be uploaded privately into the caller's own folder through
 * /api/verification/sign; only their Cloudinary ids are stored, never a URL.
 */
async function checkFile(value: unknown, uid: string, what: string, imagesOnly: boolean): Promise<PrivateFile> {
  const file = value as Partial<PrivateFile> | null;
  const publicId = typeof file?.publicId === 'string' ? file.publicId : '';
  const resourceType = file?.resourceType === 'raw' ? 'raw' : 'image';
  if (!publicId.startsWith(`lodger/verification/${uid}/`) || publicId.includes('..')) throw new ApiError(400, `Upload the ${what} again.`);
  const asset = await getPrivateAsset(resourceType, publicId);
  if (!asset) throw new ApiError(400, `We couldn't find the ${what}. Upload it again.`);
  const format = String(asset.format ?? file?.format ?? '').toLowerCase();
  const allowed: readonly string[] = imagesOnly ? VERIFICATION_FORMATS.filter((f) => f !== 'pdf') : VERIFICATION_FORMATS;
  if (!allowed.includes(format)) throw new ApiError(400, `The ${what} must be ${imagesOnly ? 'a photo (JPG, PNG or WebP)' : 'a photo or a PDF'}.`);
  if ((asset.bytes ?? 0) > MAX_VERIFICATION_FILE_BYTES) throw new ApiError(400, `The ${what} is too large (max 10 MB).`);
  return { publicId, resourceType, format };
}

export const POST = withApiHandler(async (request: Request) => {
  const decoded = await requireUser(request);
  if (!decoded.email_verified) throw new ApiError(403, 'Verify your email address first.', 'auth/email-not-verified');
  const { profile } = await requireProfile(decoded.uid, 'landlord');
  if (profile.verifiedLandlord?.checkedAt) throw new ApiError(400, "You're already verified.");

  const body = await readJson<{ documentType?: unknown; document?: unknown; propertyPhoto?: unknown; note?: unknown }>(request);
  if (!isVerificationDocumentType(body.documentType)) throw new ApiError(400, 'Choose the kind of document.');

  const limit = await checkRateLimit(verificationRateLimit, decoded.uid);
  if (!limit.success) throw new ApiError(429, "You've tried several times today. Please try again tomorrow.");

  const db = getAdminDb();
  const pending = await db.collection('verificationRequests').where('userId', '==', decoded.uid).where('status', '==', 'pending').limit(1).get();
  if (!pending.empty) throw new ApiError(409, "We're already checking your documents. You'll get a notification when it's done.");

  const [document, propertyPhoto] = await Promise.all([
    checkFile(body.document, decoded.uid, 'document', false),
    checkFile(body.propertyPhoto, decoded.uid, 'photo at the property', true),
  ]);
  const ref = db.collection('verificationRequests').doc();
  const record: VerificationRequest = {
    id: ref.id,
    userId: decoded.uid,
    userName: profile.name ?? '',
    documentType: body.documentType,
    document,
    propertyPhoto,
    note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '',
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  await ref.set(record);
  return NextResponse.json({ ok: true, id: ref.id });
});
