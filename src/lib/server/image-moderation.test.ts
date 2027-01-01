import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Anthropic from '@anthropic-ai/sdk';

// The SDK is mocked: no request ever leaves the test. The real error classes
// are kept so the module's `instanceof` checks behave as in production.
const h = vi.hoisted(() => ({ create: vi.fn(), options: [] as unknown[] }));
vi.mock('@anthropic-ai/sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@anthropic-ai/sdk')>();
  const Real = actual.default;
  class FakeAnthropic {
    static APIError = Real.APIError;
    static APIConnectionError = Real.APIConnectionError;
    static RateLimitError = Real.RateLimitError;
    static AuthenticationError = Real.AuthenticationError;
    static PermissionDeniedError = Real.PermissionDeniedError;
    static BadRequestError = Real.BadRequestError;
    beta = { messages: { create: h.create } };
    constructor(options: unknown) {
      h.options.push(options);
    }
  }
  return { ...actual, default: FakeAnthropic };
});

const { analyseImage, DEFAULT_MODERATION_MODEL, reviewMedia } = await import('./image-moderation');
const RealSdk = (await vi.importActual<typeof import('@anthropic-ai/sdk')>('@anthropic-ai/sdk')).default;

const answer = (images: object[], over: Partial<Anthropic.Beta.BetaMessage> = {}) => ({
  model: DEFAULT_MODERATION_MODEL,
  stop_reason: 'end_turn',
  stop_details: null,
  usage: { input_tokens: 1000, output_tokens: 100 },
  content: [{ type: 'text', text: JSON.stringify({ images }) }],
  ...over,
});
const item = (index: number, over: object = {}) => ({ index, safe: true, shows_home: true, stock_or_watermark: false, reason: '', ...over });
const images = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ image: { kind: 'url' as const, url: `https://res.cloudinary.com/c/image/upload/p${i}.jpg` }, label: `Image ${i + 1}` }));

beforeEach(() => {
  h.create.mockReset();
  vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
  vi.stubEnv('ANTHROPIC_MODERATION_MODEL', '');
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('reviewMedia', () => {
  it('sends every image in one structured-output request', async () => {
    h.create.mockResolvedValueOnce(answer([item(1), item(2)]));
    await reviewMedia([...images(1), { image: { kind: 'base64', data: 'AAAA' }, label: 'Image 2' }]);

    expect(h.create).toHaveBeenCalledTimes(1);
    const body = h.create.mock.calls[0][0];
    expect(body.model).toBe('claude-opus-5-6');
    expect(body.output_config.effort).toBe('low');
    expect(body.output_config.format.type).toBe('json_schema');
    expect(body.betas).toEqual(['server-side-fallback-2026-07-01']);
    expect(body.fallbacks).toBe('default');
    expect(body).not.toHaveProperty('thinking');
    expect(body).not.toHaveProperty('temperature');
    expect(body.max_tokens).toBeGreaterThanOrEqual(1500);
    const content = body.messages[0].content;
    expect(content[0]).toEqual({ type: 'text', text: 'Image 1' });
    expect(content[1]).toEqual({ type: 'image', source: { type: 'url', url: 'https://res.cloudinary.com/c/image/upload/p0.jpg' } });
    expect(content[3]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } });
    expect(content.at(-1).text).toMatch(/Check all 2 images/);
  });

  it('uses ANTHROPIC_MODERATION_MODEL when set', async () => {
    vi.stubEnv('ANTHROPIC_MODERATION_MODEL', 'claude-haiku-5-5');
    h.create.mockResolvedValueOnce(answer([item(1)]));
    await reviewMedia(images(1));
    expect(h.create.mock.calls[0][0].model).toBe('claude-haiku-5-5');
  });

  it('maps safe, unsafe, irrelevant and stock images', async () => {
    h.create.mockResolvedValueOnce(
      answer([item(1), item(2, { safe: false, reason: 'An ID card.' }), item(3, { shows_home: false, reason: 'A meme.' }), item(4, { stock_or_watermark: true })]),
    );
    const result = await reviewMedia(images(5));
    expect(result).toEqual({
      status: 'reviewed',
      reviews: [
        { safety: 'SAFE', context: 'RELEVANT', reason: '' },
        { safety: 'UNSAFE', context: 'RELEVANT', reason: 'An ID card.' },
        { safety: 'SAFE', context: 'IRRELEVANT', reason: 'A meme.' },
        { safety: 'SAFE', context: 'IRRELEVANT', reason: '', stock: true },
        null,
      ],
    });
  });

  it('reads the JSON from the last text block', async () => {
    h.create.mockResolvedValueOnce(
      answer([], { content: [{ type: 'text', text: 'ignored' }, { type: 'text', text: JSON.stringify({ images: [item(1)] }) }] as never }),
    );
    expect((await reviewMedia(images(1))).status).toBe('reviewed');
  });

  it('is undecided after a refusal, without asking again', async () => {
    h.create.mockResolvedValueOnce(answer([], { stop_reason: 'refusal', stop_details: { type: 'refusal', category: null } as never, content: [] }));
    expect(await reviewMedia(images(2))).toEqual({ status: 'undecided', reason: "Automatic photo check couldn't decide" });
    expect(h.create).toHaveBeenCalledTimes(1);
  });

  it('is undecided when the answer is cut off', async () => {
    h.create.mockResolvedValueOnce(answer([], { stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"images":[' }] as never }));
    expect((await reviewMedia(images(2))).status).toBe('undecided');
    expect(h.create).toHaveBeenCalledTimes(1);
  });

  it('asks once more after a schema failure, then gives up as undecided', async () => {
    const failed = answer([], { stop_reason: 'schema_enforcement_failed', content: [] });
    h.create.mockResolvedValueOnce(failed).mockResolvedValueOnce(answer([item(1)]));
    expect((await reviewMedia(images(1))).status).toBe('reviewed');
    expect(h.create).toHaveBeenCalledTimes(2);

    h.create.mockReset().mockResolvedValue(failed);
    expect((await reviewMedia(images(1))).status).toBe('undecided');
    expect(h.create).toHaveBeenCalledTimes(2);
  });

  it('asks once more after an answer that is not JSON or has the wrong shape', async () => {
    h.create
      .mockResolvedValueOnce(answer([], { content: [{ type: 'text', text: 'Sure! Here you go' }] as never }))
      .mockResolvedValueOnce(answer([], { content: [{ type: 'text', text: '{"photos":[]}' }] as never }));
    expect((await reviewMedia(images(1))).status).toBe('undecided');
    expect(h.create).toHaveBeenCalledTimes(2);
  });

  it('does not run without an API key', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    const result = await reviewMedia(images(1));
    expect(result.status).toBe('not_run');
    expect(result).toMatchObject({ reason: expect.stringMatching(/no API key/) });
    expect(h.create).not.toHaveBeenCalled();
  });

  it('does not run (and never throws) when the API fails', async () => {
    const error = (status: number, type: string) =>
      RealSdk.APIError.generate(status, { type: 'error', error: { type, message: 'x' } }, 'x', new Headers());

    h.create.mockRejectedValueOnce(error(429, 'rate_limit_error'));
    expect(await reviewMedia(images(1))).toEqual({ status: 'not_run', reason: 'The automatic photo check is busy right now.' });

    h.create.mockRejectedValueOnce(error(401, 'authentication_error'));
    expect(await reviewMedia(images(1))).toMatchObject({ status: 'not_run', reason: expect.stringMatching(/key was rejected/) });

    h.create.mockRejectedValueOnce(error(400, 'invalid_request_error'));
    expect(await reviewMedia(images(1))).toMatchObject({ status: 'not_run', reason: expect.stringMatching(/couldn't read the images/) });

    h.create.mockRejectedValueOnce(error(529, 'overloaded_error'));
    expect(await reviewMedia(images(1))).toMatchObject({ status: 'not_run', reason: 'The automatic photo check service failed.' });

    h.create.mockRejectedValueOnce(new RealSdk.APIConnectionError({ message: 'offline' }));
    expect(await reviewMedia(images(1))).toMatchObject({ status: 'not_run', reason: expect.stringMatching(/couldn't be reached/) });

    h.create.mockRejectedValueOnce(new Error('boom'));
    expect((await reviewMedia(images(1))).status).toBe('not_run');
  });

  it('configures the client without automatic retries', async () => {
    h.create.mockResolvedValueOnce(answer([item(1)]));
    await reviewMedia(images(1));
    expect(h.options[0]).toMatchObject({ maxRetries: 0 });
  });
});

describe('analyseImage (upload-time check)', () => {
  it('returns the shape the upload form expects', async () => {
    h.create.mockResolvedValueOnce(answer([item(1, { shows_home: false, reason: 'A selfie.' })]));
    expect(await analyseImage(Buffer.from('jpeg'))).toEqual({ safety: 'SAFE', context: 'IRRELEVANT', labels: [], reason: 'A selfie.' });
  });

  it('throws 503 when the check cannot run and 502 when it cannot decide', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    await expect(analyseImage(Buffer.from('jpeg'))).rejects.toMatchObject({ status: 503 });
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    h.create.mockResolvedValueOnce(answer([], { stop_reason: 'refusal', content: [] }));
    await expect(analyseImage(Buffer.from('jpeg'))).rejects.toMatchObject({ status: 502 });
  });
});
