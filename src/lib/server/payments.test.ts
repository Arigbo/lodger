import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Stripe from 'stripe';

const h = vi.hoisted(() => ({
  store: new Map<string, Record<string, unknown>>(),
  retrieve: vi.fn(),
  constructEvent: vi.fn(),
  uid: 'tenant1',
}));

vi.mock('@/firebase/admin', () => {
  // Runs transactions one at a time, as Firestore's retries end up doing.
  let queue: Promise<unknown> = Promise.resolve();
  return {
    getAdminAuth: () => ({ verifyIdToken: async () => ({ uid: h.uid }) }),
    getAdminDb: () => ({
      collection: (name: string) => ({ doc: (id: string) => ({ id, path: `${name}/${id}` }) }),
      runTransaction: (work: (tx: unknown) => Promise<unknown>) => {
        const run = queue.then(() =>
          work({
            get: async (ref: { path: string }) => ({ exists: h.store.has(ref.path) }),
            set: (ref: { path: string }, data: Record<string, unknown>) => h.store.set(ref.path, data),
          }),
        );
        queue = run.catch(() => {});
        return run;
      },
    }),
  };
});
vi.mock('@/lib/server/stripe', () => ({
  getStripe: () => ({
    paymentIntents: { retrieve: h.retrieve },
    webhooks: { constructEvent: h.constructEvent },
  }),
}));

import { POST as recordRoute } from '@/app/api/payments/record/route';
import { POST as webhookRoute } from '@/app/api/webhooks/stripe/route';

const intent = {
  id: 'pi_123',
  amount: 150000,
  currency: 'usd',
  status: 'succeeded',
  metadata: {
    landlordId: 'landlord1',
    tenantId: 'tenant1',
    propertyId: 'prop1',
    leaseId: 'lease1',
    type: 'Lease Activation',
    months: '3',
  },
} as unknown as Stripe.PaymentIntent;

const checkout = (body: unknown = { paymentIntentId: 'pi_123' }) =>
  recordRoute(
    new Request('http://localhost/api/payments/record', {
      method: 'POST',
      headers: { authorization: 'Bearer token' },
      body: JSON.stringify(body),
    }),
  );
const webhook = () =>
  webhookRoute(
    new Request('http://localhost/api/webhooks/stripe', {
      method: 'POST',
      headers: { 'stripe-signature': 'sig' },
      body: '{}',
    }),
  );

describe('recording a card payment', () => {
  beforeEach(() => {
    h.store.clear();
    h.uid = 'tenant1';
    h.retrieve.mockReset().mockResolvedValue(intent);
    h.constructEvent.mockReset().mockReturnValue({ id: 'evt_1', type: 'payment_intent.succeeded', data: { object: intent } });
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_test');
  });

  it('keeps one record when checkout and a redelivered webhook both report it', async () => {
    const responses = await Promise.all([checkout(), webhook(), webhook()]);
    expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
    expect([...h.store.keys()]).toEqual(['transactions/stripe_pi_123']);
  });

  it('keeps one record when the webhook arrives first', async () => {
    await webhook();
    const response = await checkout();
    expect(await response.json()).toEqual({ transactionId: 'stripe_pi_123' });
    expect(h.store.size).toBe(1);
  });

  it('takes the details from Stripe, not the browser', async () => {
    await checkout({ paymentIntentId: 'pi_123', amount: 1 });
    expect(h.store.get('transactions/stripe_pi_123')).toMatchObject({
      landlordId: 'landlord1',
      tenantId: 'tenant1',
      propertyId: 'prop1',
      leaseId: 'lease1',
      amount: 1500,
      currency: 'USD',
      months: 3,
      type: 'Lease Activation',
      paymentMethod: 'Stripe',
      status: 'Completed',
    });
  });

  it("refuses someone else's payment", async () => {
    h.uid = 'stranger';
    expect((await checkout()).status).toBe(403);
    expect(h.store.size).toBe(0);
  });

  it('refuses a payment that has not succeeded', async () => {
    h.retrieve.mockResolvedValue({ ...intent, status: 'processing' });
    expect((await checkout()).status).toBe(409);
    expect(h.store.size).toBe(0);
  });

  it('refuses a malformed payment ID without calling Stripe', async () => {
    expect((await checkout({ paymentIntentId: 'x' })).status).toBe(400);
    expect(h.retrieve).not.toHaveBeenCalled();
  });
});
