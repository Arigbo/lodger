'use client';

import { getAuth } from 'firebase/auth';

export class ApiRequestError extends Error {
  constructor(public readonly status: number, message: string, public readonly code?: string) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

/** JSON headers plus the signed-in user's Firebase ID token, if any. */
export async function authHeaders(): Promise<HeadersInit> {
  const user = getAuth().currentUser;
  const token = user ? await user.getIdToken() : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/**
 * POSTs JSON to one of our API routes, attaching the signed-in user's
 * Firebase ID token. Throws `ApiRequestError` with the server's message.
 */
export async function apiPost<T = unknown>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: await authHeaders(),
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      (data as { error?: string; message?: string }).message ||
      (data as { error?: string }).error ||
      `Request failed (${response.status})`;
    throw new ApiRequestError(response.status, message, (data as { code?: string }).code);
  }
  return data as T;
}

/** GETs one of our API routes with the signed-in user's token. */
export async function apiGet<T = unknown>(path: string): Promise<T> {
  const response = await fetch(path, { headers: await authHeaders(), cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = (data as { error?: string }).error || `Request failed (${response.status})`;
    throw new ApiRequestError(response.status, message);
  }
  return data as T;
}

/**
 * Asks the server to show the latest listings on public pages now. Fire and
 * forget: if it fails, the shared cache refreshes on its own within minutes.
 * Pass `published: true` only when a listing has just been published: the
 * server then notifies students whose home alerts match it (once per listing).
 */
export function refreshPublicListings(propertyId?: string, { published = false }: { published?: boolean } = {}): void {
  const body = propertyId ? { propertyId, ...(published ? { published: true } : {}) } : undefined;
  void apiPost('/api/properties/refresh', body).catch(() => {});
}
