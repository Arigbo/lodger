import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { ApiError } from '@/lib/server/api';
import { MEDIA_REVIEW_SCHEMA, MEDIA_REVIEW_SYSTEM_PROMPT, mediaImageLabel, mediaReviewInstruction, parseMediaReview } from '@/lib/listing-checks/media-review';
import type { PhotoReview } from '@/lib/listing-checks/photos';

/**
 * The automatic media check, shared by /api/moderate-image (the advisory
 * check while a landlord uploads a photo) and the publish gate (the enforced
 * check of a listing's photos and video frames before it goes live). The
 * provider is the Claude API; callers only see `reviewMedia` and its result,
 * so the gate and the checks don't depend on it.
 *
 * Only the images are sent: downsized Cloudinary copies by URL, or a
 * re-encoded JPEG with its EXIF (GPS, device) removed.
 */

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
/** Remote images may only be fetched from our own storage (prevents SSRF). */
export const ALLOWED_IMAGE_HOSTS = new Set(['firebasestorage.googleapis.com', 'storage.googleapis.com', 'res.cloudinary.com']);

/** The model used unless ANTHROPIC_MODERATION_MODEL says otherwise. */
export const DEFAULT_MODERATION_MODEL = 'claude-opus-5-6';
/** Beta that re-runs a declined request on Anthropic's recommended fallback model, inside the same call. */
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

export type ImageAnalysis = {
  safety: 'SAFE' | 'UNSAFE';
  context: 'RELEVANT' | 'IRRELEVANT';
  labels: string[];
  reason: string;
};

/** An image for the check: a public HTTPS URL the API fetches, or JPEG bytes (base64). */
export type MediaImage = { kind: 'url'; url: string } | { kind: 'base64'; data: string };

export type MediaReviewResult =
  /** One review per image, in order; null where an image got no answer. */
  | { status: 'reviewed'; reviews: (PhotoReview | null)[] }
  /** The check ran but couldn't give a usable answer (declined, or unusable twice): a person decides. */
  | { status: 'undecided'; reason: string }
  /** The check didn't run (no key, rate limit, outage). Recorded, never blocks publishing. */
  | { status: 'not_run'; reason: string };

const NO_KEY_REASON = "The automatic photo check isn't set up on the server (no API key).";
const UNDECIDED_REASON = "Automatic photo check couldn't decide";

/** True when the check can run. Production may have no key: callers must say so, not pretend. */
export function mediaCheckConfigured(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

export function moderationModel(): string {
  return process.env.ANTHROPIC_MODERATION_MODEL?.trim() || DEFAULT_MODERATION_MODEL;
}

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  // Reads ANTHROPIC_API_KEY. No automatic retries and a 40 s timeout: the
  // publish route has 60 s in all, and a check that can't run never blocks.
  client ??= new Anthropic({ maxRetries: 0, timeout: 40_000 });
  return client;
}

/** Only ask again after an unusable answer if the first one came back this quickly. */
const RETRY_WITHIN_MS = 20_000;

/** Room for the JSON answer (about 60 tokens an image) and the model's thinking, which counts towards the limit. */
const maxTokensFor = (count: number) => Math.min(8000, 1500 + 100 * count);

/** Why the check couldn't run, in words for the landlord and the reviewer (never the raw error). */
function notRunReason(error: unknown): string {
  if (error instanceof Anthropic.APIConnectionError) return "The automatic photo check couldn't be reached.";
  if (error instanceof Anthropic.RateLimitError) return 'The automatic photo check is busy right now.';
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return "The automatic photo check's API key was rejected.";
  }
  if (error instanceof Anthropic.BadRequestError) return "The automatic photo check couldn't read the images.";
  if (error instanceof Anthropic.APIError) return 'The automatic photo check service failed.';
  return 'The automatic photo check failed.';
}

function imageBlock(image: MediaImage): Anthropic.Beta.BetaImageBlockParam {
  return image.kind === 'url'
    ? { type: 'image', source: { type: 'url', url: image.url } }
    : { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image.data } };
}

type Attempt = { kind: 'ok'; reviews: (PhotoReview | null)[] } | { kind: 'retry'; why: string } | { kind: 'undecided'; why: string };

async function attempt(images: { image: MediaImage; label: string }[]): Promise<Attempt> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const { image, label } of images) content.push({ type: 'text', text: label }, imageBlock(image));
  content.push({ type: 'text', text: mediaReviewInstruction(images.length) });

  const response = await anthropic().beta.messages.create({
    model: moderationModel(),
    max_tokens: maxTokensFor(images.length),
    betas: [FALLBACK_BETA],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: MEDIA_REVIEW_SCHEMA } },
    system: MEDIA_REVIEW_SYSTEM_PROMPT,
    messages: [{ role: 'user', content }],
  });
  console.info(
    `Media check: ${images.length} image(s), ${response.usage.input_tokens} input / ${response.usage.output_tokens} output tokens, stop ${response.stop_reason}, model ${response.model}.`,
  );

  switch (response.stop_reason) {
    case 'end_turn': {
      // Structured output: the JSON is in the last text block.
      const text = [...response.content].reverse().find((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')?.text;
      if (!text) return { kind: 'retry', why: 'empty answer' };
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        return { kind: 'retry', why: 'answer was not JSON' };
      }
      const reviews = parseMediaReview(json, images.length);
      return reviews ? { kind: 'ok', reviews } : { kind: 'retry', why: 'answer had the wrong shape' };
    }
    case 'schema_enforcement_failed':
      // Billed, but the output is unusable: discard it and ask again once.
      return { kind: 'retry', why: 'output never matched the schema' };
    case 'refusal': {
      const details = response.stop_details;
      return { kind: 'undecided', why: `declined (${details?.type === 'refusal' ? (details.category ?? 'no category') : 'no details'})` };
    }
    case 'max_tokens':
      return { kind: 'undecided', why: 'ran out of output tokens' };
    default:
      return { kind: 'undecided', why: `stopped with ${response.stop_reason}` };
  }
}

/**
 * Checks photos and video frames in one request. Never throws: an outage,
 * a rate limit or a missing key comes back as `not_run`; a decline, a cut-off
 * answer or a second unusable answer as `undecided`.
 */
export async function reviewMedia(images: { image: MediaImage; label: string }[]): Promise<MediaReviewResult> {
  if (!mediaCheckConfigured()) return { status: 'not_run', reason: NO_KEY_REASON };
  if (!images.length) return { status: 'reviewed', reviews: [] };
  const started = Date.now();
  try {
    let last = '';
    for (let i = 0; i < 2; i++) {
      const result = await attempt(images);
      if (result.kind === 'ok') return { status: 'reviewed', reviews: result.reviews };
      last = result.why;
      if (result.kind === 'undecided') break;
      // Ask once more, if there is time left in the request.
      const again = i === 0 && Date.now() - started < RETRY_WITHIN_MS;
      console.warn(`Media check: unusable answer (${result.why})${again ? ', asking again' : ''}.`);
      if (!again) break;
    }
    console.warn(`Media check: undecided (${last}).`);
    return { status: 'undecided', reason: UNDECIDED_REASON };
  } catch (error) {
    const status = error instanceof Anthropic.APIError ? ` ${error.status ?? ''}` : '';
    console.error(`Media check failed${status}:`, (error as Error).message);
    return { status: 'not_run', reason: notRunReason(error) };
  }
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

/**
 * One image (a JPEG, metadata already removed), as /api/moderate-image
 * returns it. Throws a 503 when the check can't run and a 502 when it
 * couldn't decide; the upload form carries on without a verdict either way.
 */
export async function analyseImage(image: Buffer): Promise<ImageAnalysis> {
  const result = await reviewMedia([{ image: { kind: 'base64', data: image.toString('base64') }, label: mediaImageLabel(1, { kind: 'photo', photo: 1 }) }]);
  if (result.status === 'not_run') throw new ApiError(503, 'Image moderation is currently unavailable.');
  const review = result.status === 'reviewed' ? result.reviews[0] : null;
  if (!review) throw new ApiError(502, "The image check couldn't decide. You can still upload the photo.");
  return { safety: review.safety, context: review.context, labels: [], reason: review.reason ?? '' };
}
