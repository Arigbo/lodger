import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { isValidWebhookSignature } from './paystack';

describe('isValidWebhookSignature', () => {
  const body = JSON.stringify({ event: 'charge.success', data: { reference: 'lodger_1' } });

  afterEach(() => {
    delete process.env.PAYSTACK_SECRET_KEY;
  });

  it('accepts the HMAC-SHA512 of the body with the secret key', () => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_example';
    const signature = createHmac('sha512', 'sk_test_example').update(body).digest('hex');
    expect(isValidWebhookSignature(body, signature)).toBe(true);
  });

  it('rejects a wrong, missing or tampered signature', () => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_example';
    const signature = createHmac('sha512', 'another_key').update(body).digest('hex');
    expect(isValidWebhookSignature(body, signature)).toBe(false);
    expect(isValidWebhookSignature(body, null)).toBe(false);
    const good = createHmac('sha512', 'sk_test_example').update(body).digest('hex');
    expect(isValidWebhookSignature(body + ' ', good)).toBe(false);
  });

  it('rejects everything when Paystack is not configured', () => {
    expect(isValidWebhookSignature(body, 'abc')).toBe(false);
  });
});
