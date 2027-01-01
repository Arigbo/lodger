import 'server-only';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ApiError } from '@/lib/server/api';
import type { PhotoReview } from '@/lib/listing-checks/photos';

/**
 * Image moderation shared by /api/moderate-image (the advisory check while a
 * landlord uploads) and the publish gate (the enforced check before a listing
 * goes live). Gemini reads the image; nothing else is sent.
 */

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
/** Remote images may only be fetched from our own storage (prevents SSRF). */
export const ALLOWED_IMAGE_HOSTS = new Set(['firebasestorage.googleapis.com', 'storage.googleapis.com', 'res.cloudinary.com']);

export type ImageAnalysis = {
  safety: 'SAFE' | 'UNSAFE';
  context: 'RELEVANT' | 'IRRELEVANT';
  labels: string[];
  reason: string;
};

export const SINGLE_IMAGE_PROMPT = `Analyze this image for an apartment rental listing.
1. Safety: Is there any inappropriate content (nudity, violence, drugs, or sensitive personal info)? (SAFE or UNSAFE)
2. Context: Does this look like it belongs in a property listing (room, kitchen, bathroom, exterior, furniture)? (RELEVANT or IRRELEVANT)
3. Labels: A short list of detected room types or objects.
4. Reason: Briefly explain if it's UNSAFE or IRRELEVANT.
Return JSON only: {"safety":"SAFE"|"UNSAFE","context":"RELEVANT"|"IRRELEVANT","labels":[],"reason":""}`;

const batchPrompt = (count: number) => `You are checking ${count} photos for a student rental listing, in the order given.
For each photo decide:
1. safety: is there inappropriate content (nudity, violence, drugs, or sensitive personal info such as ID cards)? SAFE or UNSAFE
2. context: does it show the home (a room, kitchen, bathroom, building, compound, furniture)? RELEVANT or IRRELEVANT. Stock-photo style images with watermarks, memes, screenshots, people-only pictures and adverts are IRRELEVANT.
3. reason: a few words when UNSAFE or IRRELEVANT, else "".
Return JSON only, an array with exactly ${count} items in the same order: [{"safety":"SAFE","context":"RELEVANT","reason":""}]`;

/** The configured Gemini key, if any. Production may have none: callers must say so, not pretend. */
export function geminiApiKey(): string | null {
  return process.env.GOOGLE_GENAI_API_KEY || process.env.GEMINI_API_KEY || null;
}

function geminiModel(apiKey: string) {
  return new GoogleGenerativeAI(apiKey).getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-2.5-flash' });
}

/** Re-encodes as JPEG, dropping EXIF (GPS, device) before the image leaves the server. */
export async function stripMetadata(buffer: Buffer, maxSize?: number): Promise<Buffer> {
  try {
    const sharp = (await import('sharp')).default;
    let pipeline = sharp(buffer).rotate();
    if (maxSize) pipeline = pipeline.resize(maxSize, maxSize, { fit: 'inside', withoutEnlargement: true });
    return await pipeline.jpeg({ quality: 85 }).toBuffer();
  } catch (error) {
    console.error('Metadata stripping failed:', error);
    return buffer;
  }
}

/** Checks a URL points at our own storage and returns it parsed, or throws a 400. */
export function assertOwnStorageUrl(imageUrl: string): URL {
  let url: URL;
  try {
    url = new URL(imageUrl);
  } catch {
    throw new ApiError(400, 'Invalid image URL.');
  }
  if (url.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(url.hostname)) {
    throw new ApiError(400, 'Images must be uploaded to Lodger storage first.');
  }
  return url;
}

/** Downloads an image from our own storage, capped at MAX_IMAGE_BYTES. */
export async function downloadImage(imageUrl: string): Promise<Buffer> {
  const url = assertOwnStorageUrl(imageUrl);
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new ApiError(400, 'Could not download the image.');
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.byteLength > MAX_IMAGE_BYTES) throw new ApiError(413, 'Image is too large (max 8 MB).');
  return buffer;
}

/** One image, as /api/moderate-image returns it. */
export async function analyseImage(apiKey: string, image: Buffer): Promise<ImageAnalysis> {
  let analysis: ImageAnalysis = { safety: 'SAFE', context: 'RELEVANT', labels: [], reason: '' };
  try {
    const result = await geminiModel(apiKey).generateContent([
      SINGLE_IMAGE_PROMPT,
      { inlineData: { data: image.toString('base64'), mimeType: 'image/jpeg' } },
    ]);
    const match = result.response.text().match(/\{[\s\S]*\}/);
    if (match) analysis = { ...analysis, ...JSON.parse(match[0]) };
  } catch (error) {
    const message = (error as Error).message || '';
    console.error('Gemini moderation failed:', message);
    if (message.includes('quota')) throw new ApiError(503, 'Moderation quota exceeded. Please try again later.');
    throw new ApiError(502, 'Image moderation failed. Please try again.');
  }
  return analysis;
}

function parseReview(value: unknown): PhotoReview | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const safety = String(v.safety ?? '').toUpperCase();
  const context = String(v.context ?? '').toUpperCase();
  if ((safety !== 'SAFE' && safety !== 'UNSAFE') || (context !== 'RELEVANT' && context !== 'IRRELEVANT')) return null;
  return { safety, context, reason: typeof v.reason === 'string' ? v.reason.slice(0, 200) : '' } as PhotoReview;
}

/**
 * Reviews several listing photos in one Gemini request (one call per publish
 * keeps within the free tier's per-minute limits). Returns one review per
 * image, null where the answer was unusable. Throws when the call fails.
 */
export async function reviewListingPhotos(apiKey: string, images: Buffer[]): Promise<(PhotoReview | null)[]> {
  if (!images.length) return [];
  const result = await geminiModel(apiKey).generateContent([
    batchPrompt(images.length),
    ...images.map((image) => ({ inlineData: { data: image.toString('base64'), mimeType: 'image/jpeg' } })),
  ]);
  const match = result.response.text().match(/\[[\s\S]*\]/);
  const parsed: unknown = match ? JSON.parse(match[0]) : [];
  const list = Array.isArray(parsed) ? parsed : [];
  return images.map((_, i) => parseReview(list[i]));
}
