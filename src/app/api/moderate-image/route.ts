import { NextResponse } from 'next/server';
import { ApiError, readJson, requireUser, withApiHandler } from '@/lib/server/api';
import { checkRateLimit, moderationRateLimit } from '@/lib/server/rate-limit';
import { REVIEW_IMAGE_SIZE } from '@/lib/media/cloudinary-urls';
import { analyseImage, downloadImage, MAX_IMAGE_BYTES, mediaCheckConfigured, stripMetadata, type ImageAnalysis } from '@/lib/server/image-moderation';

export const dynamic = 'force-dynamic';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic']);
const CACHE_TTL = 60 * 60 * 1000;
const cache = new Map<string, { result: ImageAnalysis; timestamp: number }>();

async function loadImage(imageBase64?: string, imageUrl?: string): Promise<Buffer> {
  if (imageBase64) return Buffer.from(imageBase64, 'base64');
  return downloadImage(imageUrl!);
}

export const POST = withApiHandler(async (request: Request) => {
  const { uid } = await requireUser(request);

  if (!mediaCheckConfigured()) throw new ApiError(503, 'Image moderation is currently unavailable.');

  const limit = await checkRateLimit(moderationRateLimit, uid);
  if (!limit.success) throw new ApiError(429, 'Too many image checks. Please wait a minute and try again.');

  const { imageBase64, imageUrl, mimeType } = await readJson<{ imageBase64?: string; imageUrl?: string; mimeType?: string }>(request);
  if (!imageBase64 && !imageUrl) throw new ApiError(400, 'No image provided.');
  if (mimeType && !ALLOWED_MIME.has(mimeType)) throw new ApiError(400, 'Unsupported image type.');

  const cacheKey = `${(imageBase64 || imageUrl)!.slice(0, 64)}:${(imageBase64 || imageUrl)!.length}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return NextResponse.json({ ...cached.result, cached: true });

  const raw = await loadImage(imageBase64, imageUrl);
  if (raw.byteLength > MAX_IMAGE_BYTES) throw new ApiError(413, 'Image is too large (max 8 MB).');
  // Downsized and without EXIF: fewer tokens, and no location or device data leaves the server.
  const image = await stripMetadata(raw, REVIEW_IMAGE_SIZE);

  const analysis = await analyseImage(image);

  cache.set(cacheKey, { result: analysis, timestamp: Date.now() });
  if (cache.size > 500) {
    const now = Date.now();
    for (const [key, value] of cache) if (now - value.timestamp > CACHE_TTL) cache.delete(key);
  }

  return NextResponse.json(analysis);
});
