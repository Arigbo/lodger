'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { apiGet, apiPost } from '@/lib/api-client';
import { getErrorMessage } from '@/lib/errors';
import { formatPrice } from '@/lib/utils';
import { referralLabel } from '@/config/referral-sources';

type Listing = {
  id: string;
  title: string;
  address: string;
  school: string;
  landlordName: string;
  status: string;
  checkedAt: string | null;
  checkNote: string;
};

type PilotData = {
  listings: Listing[];
  sources: Record<string, { students: number; landlords: number }>;
  ambassadors: Record<string, number>;
  payments: { count: number; total: number; fees: number };
};

/** The UNIPORT pilot console: mark homes checked in person, and see sign-ups by channel. */
export default function PilotAdminPage() {
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();
  const [data, setData] = useState<PilotData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    apiGet<PilotData>('/api/admin/pilot')
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(getErrorMessage(e) || 'Could not load the pilot data.'));
  }, []);

  useEffect(() => {
    if (!isUserLoading && user) load();
  }, [isUserLoading, user, load]);

  const setChecked = async (listing: Listing, checked: boolean) => {
    setBusy(listing.id);
    try {
      await apiPost(`/api/admin/properties/${listing.id}/check`, { checked, note: notes[listing.id] ?? listing.checkNote });
      toast({ title: checked ? 'Marked as checked' : 'Check removed', description: listing.title });
      load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Could not update', description: getErrorMessage(e) });
    } finally {
      setBusy(null);
    }
  };

  if (isUserLoading) return null;
  if (!user) {
    return (
      <main className="container mx-auto max-w-3xl px-4 py-16">
        <p>
          <Link href="/auth/login" className="underline">
            Sign in
          </Link>{' '}
          with an admin account.
        </p>
      </main>
    );
  }

  const sources = Object.entries(data?.sources ?? {}).sort((a, b) => b[1].students + b[1].landlords - (a[1].students + a[1].landlords));
  const checkedCount = data?.listings.filter((l) => l.checkedAt).length ?? 0;

  return (
    <main className="container mx-auto max-w-5xl space-y-10 px-4 py-10">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold">Pilot console</h1>
        <p className="text-muted-foreground">
          Only mark a home checked after a visit: landlord&apos;s ID seen, proof they can rent it out, video walkthrough
          reviewed by a second person.
        </p>
      </header>

      {error && <p className="rounded-2xl bg-destructive/10 p-4 text-destructive">{error}</p>}
      {!data && !error && <p className="text-muted-foreground">Loading…</p>}

      {data && (
        <>
          <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Stat label="Listings" value={String(data.listings.length)} />
            <Stat label="Checked" value={String(checkedCount)} />
            <Stat label="Online payments" value={String(data.payments.count)} />
            <Stat label="Lodger fees" value={formatPrice(data.payments.fees, 'NGN')} />
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold">Sign-ups by how they heard about Lodger</h2>
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-2">Source</th>
                  <th className="py-2 text-right">Students</th>
                  <th className="py-2 text-right">Landlords</th>
                </tr>
              </thead>
              <tbody>
                {sources.map(([source, counts]) => (
                  <tr key={source} className="border-t">
                    <td className="py-2">{referralLabel(source)}</td>
                    <td className="py-2 text-right">{counts.students}</td>
                    <td className="py-2 text-right">{counts.landlords}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {Object.keys(data.ambassadors).length > 0 && (
              <p className="text-sm text-muted-foreground">
                By ambassador:{' '}
                {Object.entries(data.ambassadors)
                  .sort((a, b) => b[1] - a[1])
                  .map(([name, n]) => `${name} (${n})`)
                  .join(', ')}
              </p>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold">Listings</h2>
            <ul className="space-y-3">
              {data.listings.map((listing) => (
                <li key={listing.id} className="flex flex-col gap-3 rounded-2xl border p-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0 space-y-1">
                    <p className="flex items-center gap-2 font-bold">
                      {listing.checkedAt && <ShieldCheck className="h-4 w-4 text-emerald-600" aria-label="Checked" />}
                      <Link href={`/properties/${listing.id}`} className="truncate hover:underline">
                        {listing.title}
                      </Link>
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {listing.landlordName} · {listing.address || 'No address'}
                      {listing.school ? ` · near ${listing.school}` : ''}
                    </p>
                    {listing.checkedAt && (
                      <p className="text-xs text-emerald-700">Checked {new Date(listing.checkedAt).toLocaleDateString('en-GB')}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Input
                      aria-label={`Check note for ${listing.title}`}
                      placeholder="Note (who visited, what was seen)"
                      defaultValue={listing.checkNote}
                      onChange={(e) => setNotes((n) => ({ ...n, [listing.id]: e.target.value }))}
                      className="w-56"
                    />
                    {listing.checkedAt ? (
                      <Button variant="outline" disabled={busy === listing.id} onClick={() => setChecked(listing, false)}>
                        Remove check
                      </Button>
                    ) : (
                      <Button disabled={busy === listing.id} onClick={() => setChecked(listing, true)}>
                        Mark checked
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}
