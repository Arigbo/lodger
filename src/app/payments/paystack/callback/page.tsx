'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useUser } from '@/firebase';
import { apiGet } from '@/lib/api-client';
import { getErrorMessage } from '@/lib/errors';
import { formatPrice } from '@/lib/utils';

type VerifyResult = {
  status: string;
  amount?: number;
  currency?: string;
  type?: string;
  propertyId?: string | null;
};

type View =
  | { kind: 'checking' }
  | { kind: 'success'; result: VerifyResult }
  | { kind: 'pending'; result: VerifyResult }
  | { kind: 'failed'; message: string; propertyId?: string | null };

/** Paystack sends the tenant back here; we confirm the payment with Paystack before showing success. */
function PaystackCallback() {
  const params = useSearchParams();
  const reference = params.get('reference') || params.get('trxref') || '';
  const { user, isUserLoading } = useUser();
  const [checked, setView] = useState<View>({ kind: 'checking' });
  // Nothing to check without a reference or a signed-in user.
  const view: View = isUserLoading
    ? { kind: 'checking' }
    : !reference
      ? { kind: 'failed', message: 'No payment reference was found.' }
      : !user
        ? { kind: 'failed', message: 'Sign in again to see your payment.' }
        : checked;

  useEffect(() => {
    if (isUserLoading || !reference || !user) return;
    let cancelled = false;
    apiGet<VerifyResult>(`/api/paystack/verify?reference=${encodeURIComponent(reference)}`)
      .then((result) => {
        if (cancelled) return;
        if (result.status === 'success') setView({ kind: 'success', result });
        else if (['ongoing', 'pending', 'processing', 'queued'].includes(result.status)) setView({ kind: 'pending', result });
        else setView({ kind: 'failed', message: 'The payment was not completed. You have not been charged.', propertyId: result.propertyId });
      })
      .catch((error) => !cancelled && setView({ kind: 'failed', message: getErrorMessage(error) || 'Could not confirm the payment.' }));
    return () => {
      cancelled = true;
    };
  }, [reference, user, isUserLoading]);

  const tenancyHref = (id?: string | null) => (id ? `/student/tenancy/${id}` : '/student');

  return (
    <main className="container mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center gap-6 px-4 text-center">
      {view.kind === 'checking' && (
        <>
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden />
          <h1 className="text-2xl font-bold">Confirming your payment…</h1>
          <p className="text-muted-foreground">This takes a few seconds. Please don&apos;t close this page.</p>
        </>
      )}
      {view.kind === 'success' && (
        <>
          <CheckCircle2 className="h-14 w-14 text-green-600" aria-hidden />
          <h1 className="text-3xl font-bold">Payment received</h1>
          <p className="text-muted-foreground">
            {formatPrice(view.result.amount ?? 0, view.result.currency || 'NGN')} paid
            {view.result.type === 'Lease Activation' ? '. Your lease is now active.' : ' and recorded on your tenancy.'} A receipt is
            on its way from Paystack.
          </p>
          <Button asChild className="rounded-2xl">
            <Link href={tenancyHref(view.result.propertyId)}>Go to my tenancy</Link>
          </Button>
        </>
      )}
      {view.kind === 'pending' && (
        <>
          <Clock className="h-14 w-14 text-amber-500" aria-hidden />
          <h1 className="text-2xl font-bold">Payment still processing</h1>
          <p className="text-muted-foreground">
            Bank transfers can take a few minutes. We&apos;ll record it automatically as soon as Paystack confirms it.
          </p>
          <Button asChild variant="outline" className="rounded-2xl">
            <Link href={tenancyHref(view.result.propertyId)}>Back to my tenancy</Link>
          </Button>
        </>
      )}
      {view.kind === 'failed' && (
        <>
          <XCircle className="h-14 w-14 text-destructive" aria-hidden />
          <h1 className="text-2xl font-bold">Payment not confirmed</h1>
          <p className="text-muted-foreground">{view.message}</p>
          <Button asChild variant="outline" className="rounded-2xl">
            <Link href={tenancyHref(view.propertyId)}>Back to my tenancy</Link>
          </Button>
        </>
      )}
    </main>
  );
}

export default function PaystackCallbackPage() {
  return (
    <Suspense fallback={null}>
      <PaystackCallback />
    </Suspense>
  );
}
