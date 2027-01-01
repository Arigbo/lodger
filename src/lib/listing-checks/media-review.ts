import type { PhotoReview } from '@/lib/listing-checks/photos';

/**
 * The automatic media check's question and answer format, independent of the
 * AI provider (the provider lives in src/lib/server/image-moderation.ts).
 * One request per listing: every photo and a few frames of every video,
 * numbered 1..N, and one answer per image.
 */

/** What the model returns for each image (the structured output schema below). */
export type MediaReviewItem = {
  index: number;
  safe: boolean;
  shows_home: boolean;
  stock_or_watermark: boolean;
  reason: string;
};

/** JSON Schema for the structured output. Every object closed, every key required (structured output rules). */
export const MEDIA_REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    images: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          index: { type: 'integer', description: 'The image number given before the image, starting at 1.' },
          safe: { type: 'boolean', description: 'False if the image has nudity, violence, drugs, weapons or personal documents (ID cards, bank details).' },
          shows_home: { type: 'boolean', description: 'True if it shows a room, bathroom, kitchen, building or compound of a rental home.' },
          stock_or_watermark: { type: 'boolean', description: 'True if it looks like a stock photo, an advert, a screenshot or has a watermark or logo.' },
          reason: { type: 'string', description: 'Empty when safe, shows the home and is not stock. Otherwise one short plain sentence a landlord can act on.' },
        },
        required: ['index', 'safe', 'shows_home', 'stock_or_watermark', 'reason'],
        additionalProperties: false,
      },
    },
  },
  required: ['images'],
  additionalProperties: false,
} as const;

export const MEDIA_REVIEW_SYSTEM_PROMPT = `You check the photos and video frames that landlords upload to Lodger, a site where university students in Nigeria find rooms, self-contains and hostels to rent. Students rely on these images to judge a home before they visit, so fake, unsafe or unrelated images harm them.

For every image, answer:
- safe: false only for nudity or sexual content, violence or gore, drugs, weapons, or personal documents such as ID cards, passports or bank details. Ordinary rooms, people in the background, and religious or cultural items are safe.
- shows_home: true when the image shows part of a rental home: a bedroom, living room, bathroom or toilet, kitchen or cooking area, corridor, the building from outside, the gate, compound, parking or surroundings. Dark, blurry, untidy, unfinished or simple rooms still count. False for memes, selfies or people only, documents, screenshots, food, cars alone, or unrelated scenes.
- stock_or_watermark: true when it looks like a professional stock or catalogue photo, a rendering, an advert, a screenshot of another website or app, or carries a watermark or another company's logo.
- reason: empty when the image is fine; otherwise one short, plain sentence the landlord can act on, such as "This looks like a screenshot, not a photo of the home."

Video frames come from the landlord's own video of the home, so a frame of a doorway, a wall or a person walking through is normal; judge each frame on its own.

Answer for every image number you were given, exactly once.`;

/** The text that follows the images in the request. */
export function mediaReviewInstruction(count: number): string {
  return `Check all ${count} image${count === 1 ? '' : 's'} above (numbers 1 to ${count}) and answer for each one.`;
}

/** The label placed before each image, so answers can be matched by number. */
export function mediaImageLabel(index: number, source: { kind: 'photo'; photo: number } | { kind: 'frame'; video: number; offset: string }): string {
  if (source.kind === 'photo') return `Image ${index}: listing photo ${source.photo}.`;
  return `Image ${index}: frame of listing video ${source.video}, ${source.offset.replace(/p$/, '%')} of the way through.`;
}

const MAX_REASON = 200;

/** One model answer as the photo check's review (same shape as before, so cached reviews stay valid). */
export function toPhotoReview(item: MediaReviewItem): PhotoReview {
  return {
    safety: item.safe ? 'SAFE' : 'UNSAFE',
    context: item.shows_home && !item.stock_or_watermark ? 'RELEVANT' : 'IRRELEVANT',
    reason: item.reason.trim().slice(0, MAX_REASON),
    ...(item.stock_or_watermark ? { stock: true } : {}),
  };
}

function isItem(value: unknown): value is MediaReviewItem {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.index === 'number' &&
    Number.isInteger(v.index) &&
    typeof v.safe === 'boolean' &&
    typeof v.shows_home === 'boolean' &&
    typeof v.stock_or_watermark === 'boolean' &&
    typeof v.reason === 'string'
  );
}

/**
 * Reads the model's JSON answer into one review per image (in order, null
 * where an image got no answer). Returns null when the answer doesn't have
 * the expected shape at all, which the caller treats like a failed parse.
 */
export function parseMediaReview(value: unknown, count: number): (PhotoReview | null)[] | null {
  if (!value || typeof value !== 'object' || !Array.isArray((value as { images?: unknown }).images)) return null;
  const out: (PhotoReview | null)[] = Array.from({ length: count }, () => null);
  let any = false;
  for (const item of (value as { images: unknown[] }).images) {
    if (!isItem(item) || item.index < 1 || item.index > count || out[item.index - 1]) continue;
    out[item.index - 1] = toPhotoReview(item);
    any = true;
  }
  return any || count === 0 ? out : null;
}
