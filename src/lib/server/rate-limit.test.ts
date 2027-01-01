import { describe, expect, it, vi } from 'vitest';
import type { Ratelimit } from '@upstash/ratelimit';

vi.mock('@/lib/server/redis', () => ({ redis: null }));

import { checkRateLimit } from '@/lib/server/rate-limit';

const limiter = (limit: () => Promise<unknown>) => ({ limit }) as unknown as Ratelimit;

describe('checkRateLimit', () => {
  it('allows every request when rate limiting is not configured', async () => {
    await expect(checkRateLimit(null, 'u1')).resolves.toMatchObject({ success: true });
  });

  it('passes through the limiter result', async () => {
    const result = { success: false, limit: 5, remaining: 0, reset: 123 };
    await expect(checkRateLimit(limiter(async () => result), 'u1')).resolves.toEqual(result);
  });

  it('allows the request and logs when the rate-limit store is unreachable', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const down = limiter(async () => { throw new TypeError('fetch failed'); });
    await expect(checkRateLimit(down, 'u1')).resolves.toMatchObject({ success: true });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
