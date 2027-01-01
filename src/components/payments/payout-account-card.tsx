'use client';

import { useEffect, useMemo, useState } from 'react';
import { Landmark, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { apiGet, apiPost } from '@/lib/api-client';
import { getErrorMessage } from '@/lib/errors';
import type { PrivateUserDetails } from '@/types';

type Bank = { name: string; code: string };
type PayoutAccount = NonNullable<PrivateUserDetails['payoutAccount']>;

/**
 * Where a landlord's naira rent is paid. Tenants pay online through Paystack
 * and the landlord's share goes straight to this account. Shown in the
 * Payouts part of the settings page, which explains Lodger's fee.
 */
export function PayoutAccountCard({ payoutAccount }: { payoutAccount?: PayoutAccount }) {
  const { toast } = useToast();
  // The profile can load after this mounts, so fall back to the prop until a save.
  const [savedHere, setSaved] = useState<PayoutAccount | undefined>();
  const saved = savedHere ?? payoutAccount;
  const [editingChoice, setEditing] = useState<boolean | null>(null);
  const editing = editingChoice ?? !saved;
  const [banks, setBanks] = useState<Bank[] | null>(null);
  const [bankError, setBankError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!editing || banks) return;
    apiGet<{ banks: Bank[] }>('/api/paystack/banks')
      .then((data) => setBanks(data.banks))
      .catch((error) => setBankError(getErrorMessage(error) || 'Could not load the list of banks.'));
  }, [editing, banks]);

  const shownBanks = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return (banks ?? []).filter((b) => !q || b.name.toLowerCase().includes(q)).slice(0, 200);
  }, [banks, filter]);

  const save = async () => {
    setIsSaving(true);
    try {
      const { payoutAccount: account } = await apiPost<{ payoutAccount: PayoutAccount }>('/api/paystack/payout-account', {
        bankCode,
        accountNumber,
      });
      setSaved(account);
      setEditing(false);
      setAccountNumber('');
      toast({ title: 'Payout account saved', description: `Rent will be paid to ${account.accountName}.` });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Could not save account', description: getErrorMessage(error) });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
        {saved && !editing ? (
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between rounded-xl bg-emerald-50 p-4 text-emerald-900">
            <div className="flex items-center gap-4">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
              <div>
                <p className="font-medium">{saved.accountName}</p>
                <p className="text-sm text-emerald-900/80">
                  {saved.bankName} ••••{saved.last4}
                </p>
              </div>
            </div>
            <Button variant="outline" className="rounded-lg" onClick={() => setEditing(true)}>
              Change account
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="bank-filter">Bank</Label>
              {bankError ? (
                <p className="text-sm text-destructive">{bankError}</p>
              ) : !banks ? (
                <p className="text-sm text-muted-foreground">Loading banks…</p>
              ) : (
                <>
                  <Input
                    id="bank-filter"
                    placeholder="Search your bank"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className="rounded-lg"
                  />
                  <select
                    aria-label="Choose your bank"
                    size={6}
                    value={bankCode}
                    onChange={(e) => setBankCode(e.target.value)}
                    className="w-full rounded-lg border bg-background p-2 text-sm"
                  >
                    {shownBanks.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="account-number">Account number</Label>
              <Input
                id="account-number"
                inputMode="numeric"
                autoComplete="off"
                maxLength={10}
                placeholder="10-digit NUBAN"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                className="rounded-lg"
              />
              <p className="text-xs text-muted-foreground">
                We check the name on the account with your bank. It should match your name or your business name.
              </p>
            </div>
            <div className="flex gap-3">
              <Button onClick={save} disabled={isSaving || !bankCode || accountNumber.length !== 10} className="rounded-lg">
                <Landmark className="mr-2 h-4 w-4" aria-hidden />
                {isSaving ? 'Checking account…' : 'Save payout account'}
              </Button>
              {saved && (
                <Button variant="ghost" className="rounded-lg" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              )}
            </div>
          </div>
        )}
    </div>
  );
}
