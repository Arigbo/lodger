import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ApiError } from '@/lib/server/api';

/**
 * A small Paystack client (https://paystack.com/docs/api). Rent is collected
 * in naira with a split: each landlord has a Paystack subaccount that receives
 * their share, and Lodger's fee stays in the main account.
 */
const BASE_URL = 'https://api.paystack.co';

export function isPaystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

function secretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new ApiError(503, 'Online payments are not set up yet. Please pay your landlord directly for now.');
  return key;
}

type PaystackEnvelope<T> = { status: boolean; message?: string; data: T; meta?: { next?: string | null } };

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<PaystackEnvelope<T>> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: init.method ?? 'GET',
    headers: { Authorization: `Bearer ${secretKey()}`, 'Content-Type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as Partial<PaystackEnvelope<T>>;
  if (!res.ok || json.status === false) {
    const message = json.message || `Paystack request failed (${res.status})`;
    // 4xx messages from Paystack are about the input (e.g. "Could not resolve account name").
    throw new ApiError(res.status >= 500 ? 502 : 400, message);
  }
  return json as PaystackEnvelope<T>;
}

export type Bank = { name: string; code: string; active: boolean };

let bankCache: { at: number; banks: Bank[] } | null = null;

/** Nigerian banks that can receive payouts (cached for a day). */
export async function listBanks(): Promise<Bank[]> {
  if (bankCache && Date.now() - bankCache.at < 24 * 60 * 60 * 1000) return bankCache.banks;
  const banks: Bank[] = [];
  let next: string | null | undefined;
  for (let page = 0; page < 10; page++) {
    const query = new URLSearchParams({ country: 'nigeria', currency: 'NGN', perPage: '100', use_cursor: 'true' });
    if (next) query.set('next', next);
    const res = await call<Bank[]>(`/bank?${query}`);
    banks.push(...res.data);
    next = res.meta?.next;
    if (!next) break;
  }
  const unique = [...new Map(banks.filter((b) => b.active !== false).map((b) => [b.code, b])).values()]
    .map(({ name, code, active }) => ({ name, code, active }))
    .sort((a, b) => a.name.localeCompare(b.name));
  bankCache = { at: Date.now(), banks: unique };
  return unique;
}

export async function resolveAccount(accountNumber: string, bankCode: string) {
  const query = new URLSearchParams({ account_number: accountNumber, bank_code: bankCode });
  return (await call<{ account_number: string; account_name: string }>(`/bank/resolve?${query}`)).data;
}

type SubaccountInput = {
  business_name: string;
  bank_code: string;
  account_number: string;
  /** The share of each payment that stays with Lodger's main account. */
  percentage_charge: number;
};

export async function createSubaccount(input: SubaccountInput) {
  return (await call<{ subaccount_code: string }>('/subaccount', { method: 'POST', body: input })).data;
}

export async function updateSubaccount(code: string, input: SubaccountInput) {
  return (await call<{ subaccount_code: string }>(`/subaccount/${encodeURIComponent(code)}`, { method: 'PUT', body: input })).data;
}

export type PaymentMetadata = {
  leaseId: string;
  tenantId: string;
  landlordId: string;
  propertyId: string;
  months: number;
  /** Rent periods paid: months for monthly rent, years (or 0.5) for yearly rent. */
  periods: number;
  type: 'Rent' | 'Lease Activation';
};

/**
 * How a payment is split between Lodger and the landlord's subaccount. The fee
 * is always sent explicitly, because Paystack would otherwise fall back to the
 * subaccount's stored percentage. With a fee, Lodger pays Paystack's charges
 * out of it; with no fee (launch), the landlord's share bears them, so Lodger
 * never pays card fees out of nothing.
 */
export function splitParams(platformFeeMinor: number) {
  const fee = Number.isSafeInteger(platformFeeMinor) && platformFeeMinor > 0 ? platformFeeMinor : 0;
  return { transaction_charge: fee, bearer: fee > 0 ? ('account' as const) : ('subaccount' as const) };
}

export async function initializeTransaction(input: {
  email: string;
  amountMinor: number;
  reference: string;
  callbackUrl: string;
  subaccount: string;
  platformFeeMinor: number;
  metadata: PaymentMetadata;
}) {
  const res = await call<{ authorization_url: string; reference: string }>('/transaction/initialize', {
    method: 'POST',
    body: {
      email: input.email,
      amount: String(input.amountMinor),
      currency: 'NGN',
      reference: input.reference,
      callback_url: input.callbackUrl,
      subaccount: input.subaccount,
      ...splitParams(input.platformFeeMinor),
      metadata: input.metadata,
    },
  });
  return res.data;
}

export type VerifiedTransaction = {
  status: 'success' | 'failed' | 'abandoned' | 'ongoing' | 'pending' | 'reversed' | string;
  reference: string;
  amount: number;
  currency: string;
  channel?: string;
  paid_at?: string | null;
  fees?: number | null;
  /** How Paystack split the payment, in kobo; `integration` is Lodger's share after Paystack's charges. */
  fees_split?: {
    paystack?: number;
    integration?: number;
    subaccount?: number;
    params?: { bearer?: string; transaction_charge?: string | number };
  } | null;
  metadata?: Partial<PaymentMetadata> | string | null;
};

export async function verifyTransaction(reference: string): Promise<VerifiedTransaction> {
  return (await call<VerifiedTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`)).data;
}

/** Checks the `x-paystack-signature` header: HMAC-SHA512 of the raw body with the secret key. */
export function isValidWebhookSignature(rawBody: string, signature: string | null): boolean {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key || !signature) return false;
  const expected = createHmac('sha512', key).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
