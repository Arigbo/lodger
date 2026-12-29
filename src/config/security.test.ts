import { afterEach, describe, expect, it, vi } from 'vitest';
import { LANDING_FRAME_ANCESTORS, securityHeaders } from './security';

const read = (headers: { key: string; value: string }[]) => {
  const get = (key: string) => headers.find((h) => h.key === key)?.value;
  const csp = get('Content-Security-Policy') ?? get('Content-Security-Policy-Report-Only') ?? '';
  return {
    frameOptions: get('X-Frame-Options'),
    ancestors: csp.split('; ').find((d) => d.startsWith('frame-ancestors')),
  };
};

describe('framing rules', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('blocks other sites from framing pages by default', () => {
    expect(read(securityHeaders())).toEqual({ frameOptions: 'SAMEORIGIN', ancestors: "frame-ancestors 'self'" });
  });

  it('lets only the portfolio frame the landing page', () => {
    expect(read(securityHeaders(LANDING_FRAME_ANCESTORS))).toEqual({
      frameOptions: undefined,
      ancestors: "frame-ancestors 'self' https://arigbo-jesse.vercel.app",
    });
  });

  it('keeps X-Frame-Options while the policy is report-only', () => {
    vi.stubEnv('CSP_REPORT_ONLY', 'true');
    expect(read(securityHeaders(LANDING_FRAME_ANCESTORS)).frameOptions).toBe('SAMEORIGIN');
  });
});
