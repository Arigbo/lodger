import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { isValidWebhookSignature, splitParams } from './paystack';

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

describe('splitParams', () => {
  it('sends Lodger fee explicitly and Lodger pays Paystack charges from it', () => {
    expect(splitParams(4_500_000)).toEqual({ transaction_charge: 4_500_000, bearer: 'account' });
  });
  it('sends a zero fee during launch and the landlord share bears the charges', () => {
    expect(splitParams(0)).toEqual({ transaction_charge: 0, bearer: 'subaccount' });
    expect(splitParams(-1)).toEqual({ transaction_charge: 0, bearer: 'subaccount' });
    expect(splitParams(Number.NaN)).toEqual({ transaction_charge: 0, bearer: 'subaccount' });
  });
});
