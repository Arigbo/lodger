import { describe, expect, it } from 'vitest';
import { MEDIA_REVIEW_SCHEMA, mediaImageLabel, parseMediaReview, toPhotoReview } from './media-review';
import { checkPhotoReviews, UNDECIDED, type PhotoReview } from './photos';
import { checkVideoReviews } from './videos';

const item = (index: number, over: Partial<{ safe: boolean; shows_home: boolean; stock_or_watermark: boolean; reason: string }> = {}) => ({
  index,
  safe: true,
  shows_home: true,
  stock_or_watermark: false,
  reason: '',
  ...over,
});
const ok: PhotoReview = { safety: 'SAFE', context: 'RELEVANT', reason: '' };
const off: PhotoReview = { safety: 'SAFE', context: 'IRRELEVANT', reason: 'A selfie.' };
const bad: PhotoReview = { safety: 'UNSAFE', context: 'RELEVANT', reason: 'An ID card.' };

describe('media review answer', () => {
  it('has a closed schema with every key required', () => {
    const image = MEDIA_REVIEW_SCHEMA.properties.images.items;
    expect(image.additionalProperties).toBe(false);
    expect([...image.required].sort()).toEqual(Object.keys(image.properties).sort());
    expect(MEDIA_REVIEW_SCHEMA.additionalProperties).toBe(false);
  });

  it('maps each answer to a review', () => {
    expect(toPhotoReview(item(1))).toEqual({ safety: 'SAFE', context: 'RELEVANT', reason: '' });
    expect(toPhotoReview(item(1, { safe: false, reason: 'Nudity.' }))).toEqual({ safety: 'UNSAFE', context: 'RELEVANT', reason: 'Nudity.' });
    expect(toPhotoReview(item(1, { shows_home: false }))).toMatchObject({ context: 'IRRELEVANT' });
    expect(toPhotoReview(item(1, { stock_or_watermark: true }))).toMatchObject({ context: 'IRRELEVANT', stock: true });
    expect(toPhotoReview(item(1, { reason: 'x'.repeat(500) })).reason).toHaveLength(200);
  });

  it('matches answers by number, whatever their order', () => {
    const parsed = parseMediaReview({ images: [item(3, { shows_home: false }), item(1)] }, 3);
    expect(parsed).toEqual([{ safety: 'SAFE', context: 'RELEVANT', reason: '' }, null, { safety: 'SAFE', context: 'IRRELEVANT', reason: '' }]);
  });

  it('ignores out-of-range, repeated and malformed answers', () => {
    const parsed = parseMediaReview({ images: [item(0), item(9), item(1), item(1, { safe: false }), { index: 2, safe: 'yes' }] }, 2);
    expect(parsed).toEqual([{ safety: 'SAFE', context: 'RELEVANT', reason: '' }, null]);
  });

  it('returns null for an answer of the wrong shape', () => {
    expect(parseMediaReview(null, 1)).toBeNull();
    expect(parseMediaReview([item(1)], 1)).toBeNull();
    expect(parseMediaReview({ images: [] }, 2)).toBeNull();
    expect(parseMediaReview({ images: [{ index: 1 }] }, 1)).toBeNull();
  });

  it('labels photos and video frames', () => {
    expect(mediaImageLabel(1, { kind: 'photo', photo: 4 })).toBe('Image 1: listing photo 4.');
    expect(mediaImageLabel(5, { kind: 'frame', video: 2, offset: '40p' })).toBe('Image 5: frame of listing video 2, 40% of the way through.');
  });
});

describe('photo check', () => {
  it('sends undecided photos to a person', () => {
    const result = checkPhotoReviews(UNDECIDED);
    expect(result.outcome).toBe('review');
    expect(result.reason).toMatch(/couldn't decide/);
  });

  it('asks for the landlord’s own photos instead of stock ones', () => {
    const result = checkPhotoReviews([ok, { safety: 'SAFE', context: 'IRRELEVANT', stock: true }, off]);
    expect(result.outcome).toBe('review');
    expect(result.reason).toMatch(/Photo 3 doesn't look like a photo of the home/);
    expect(result.reason).toMatch(/Photo 2 looks like a stock photo/);
  });
});

describe('video check', () => {
  const v = (...frames: (PhotoReview | null)[]) => ({ url: 'https://res.cloudinary.com/c/video/upload/v1/x.mp4', frames });

  it('passes videos with a frame of the home', () => {
    expect(checkVideoReviews([v(ok, off, ok)]).outcome).toBe('pass');
    // A doorway or a person walking through is normal in a walkthrough.
    expect(checkVideoReviews([v(off, ok, null)]).outcome).toBe('pass');
  });

  it('fails a video with an unsafe frame', () => {
    const result = checkVideoReviews([v(ok, ok, ok), v(ok, bad, ok)]);
    expect(result.outcome).toBe('fail');
    expect(result.reason).toMatch(/^Video 2 isn't allowed on Lodger/);
  });

  it('reviews videos that never show the home, or look like adverts', () => {
    const result = checkVideoReviews([v(off, off, off), v(ok, { ...ok, context: 'IRRELEVANT', stock: true }, ok)]);
    expect(result.outcome).toBe('review');
    expect(result.reason).toMatch(/Video 1 doesn't seem to show the home/);
    expect(result.reason).toMatch(/Video 2 looks like an advert/);
  });

  it('records unreadable videos as not run, without holding the listing', () => {
    const result = checkVideoReviews([v(ok, ok, ok), v(null, null, null)]);
    expect(result.outcome).toBe('not_run');
    expect(result.reason).toMatch(/couldn't read video 2/);
    expect(checkVideoReviews([v()]).outcome).toBe('not_run');
  });

  it('is not run without a result, and sent to a person when undecided', () => {
    expect(checkVideoReviews(null, 'No key.')).toMatchObject({ outcome: 'not_run', reason: 'No key. Videos were not checked automatically.' });
    expect(checkVideoReviews(UNDECIDED)).toMatchObject({ id: 'video', outcome: 'review' });
  });
});
