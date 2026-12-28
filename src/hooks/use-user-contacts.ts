'use client';

import { useEffect, useMemo, useState } from 'react';
import { useUser } from '@/firebase';
import { apiPost } from '@/lib/api-client';
import { MAX_CONTACT_IDS } from '@/lib/contacts';
import type { UserContactDetails } from '@/types';

type Contacts = Record<string, UserContactDetails>;

/**
 * Fetches the email, phone and legal name of other users the signed-in user
 * is renting with, from /api/users/contacts. Those details are private in
 * Firestore; users with no rental link come back without any.
 */
export function useUserContacts(ids: readonly (string | null | undefined)[]) {
  const { user } = useUser();
  const key = useMemo(
    () => [...new Set(ids.filter((id): id is string => !!id))].sort().join(','),
    [ids],
  );
  const [result, setResult] = useState<{ key: string; contacts: Contacts } | null>(null);

  useEffect(() => {
    if (!user || !key) return;
    let cancelled = false;
    const ids = key.split(',');
    const batches: string[][] = [];
    for (let i = 0; i < ids.length; i += MAX_CONTACT_IDS) batches.push(ids.slice(i, i + MAX_CONTACT_IDS));
    Promise.all(batches.map((batch) => apiPost<{ contacts: Contacts }>('/api/users/contacts', { ids: batch })))
      .then((responses) => {
        if (!cancelled) setResult({ key, contacts: Object.assign({}, ...responses.map((r) => r.contacts)) });
      })
      .catch((error) => {
        console.warn('Could not load contact details:', error);
        if (!cancelled) setResult({ key, contacts: {} });
      });
    return () => {
      cancelled = true;
    };
  }, [user, key]);

  const loaded = result?.key === key;
  return {
    contacts: loaded ? result.contacts : ({} as Contacts),
    isLoading: !!user && !!key && !loaded,
  };
}

/** One user's contact details (see {@link useUserContacts}). */
export function useUserContact(id: string | null | undefined) {
  const ids = useMemo(() => [id], [id]);
  const { contacts, isLoading } = useUserContacts(ids);
  return { contact: id ? contacts[id] : undefined, isLoading };
}
