import 'server-only';
import { createHash } from 'node:crypto';
import { ApiError } from '@/lib/server/api';

/** Cloudinary credentials, or a 503 when media isn't configured. */
export function cloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) throw new ApiError(503, 'Media storage is not configured.', 'media/not-configured');
  return { cloudName, apiKey, apiSecret };
}

/** Cloudinary's request signature: sorted `key=value` pairs joined by `&`, plus the secret, SHA-1. */
export function signCloudinaryParams(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== '' && params[k] !== undefined)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHash('sha1').update(toSign + apiSecret).digest('hex');
}

/** Looks up a privately stored asset with the Admin API; null if it doesn't exist. */
export async function getPrivateAsset(resourceType: 'image' | 'raw', publicId: string): Promise<{ format?: string; bytes?: number } | null> {
  const { cloudName, apiKey, apiSecret } = cloudinaryConfig();
  const url = `https://api.cloudinary.com/v1_1/${cloudName}/resources/${resourceType}/private/${publicId.split('/').map(encodeURIComponent).join('/')}`;
  const response = await fetch(url, { headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}` } });
  if (response.status === 404) return null;
  if (!response.ok) throw new ApiError(502, 'Could not check the uploaded file. Please try again.');
  return (await response.json()) as { format?: string; bytes?: number };
}
