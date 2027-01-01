import { NextResponse } from 'next/server';
import { ApiError, readJson, requireProfile, requireUser, withApiHandler } from '@/lib/server/api';
import { cloudinaryConfig, signCloudinaryParams } from '@/lib/server/cloudinary';
import { checkRateLimit, verificationRateLimit } from '@/lib/server/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * Signs a PRIVATE direct-to-Cloudinary upload for a landlord's verification
 * document or property photo. `type: private` means the file can't be
 * opened from a URL: only the server (and lodger-admin, with short-lived
 * signed download links) can read it. The folder is always the caller's own.
 */
export const POST = withApiHandler(async (request: Request) => {
  const { uid } = await requireUser(request);
  await requireProfile(uid, 'landlord');
  const { kind } = await readJson<{ kind?: unknown }>(request);
  if (kind !== 'document' && kind !== 'property-photo') throw new ApiError(400, 'Invalid upload.');

  const limit = await checkRateLimit(verificationRateLimit, uid);
  if (!limit.success) throw new ApiError(429, "You've uploaded several files today. Please try again tomorrow.");

  const { cloudName, apiKey, apiSecret } = cloudinaryConfig();
  const params = {
    folder: `lodger/verification/${uid}`,
    public_id: `${kind}-${Date.now()}`,
    timestamp: Math.floor(Date.now() / 1000),
    type: 'private',
  };
  return NextResponse.json({ cloudName, apiKey, ...params, signature: signCloudinaryParams(params, apiSecret) });
});
