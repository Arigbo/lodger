'use client';

import { useState } from 'react';
import { reload, sendEmailVerification } from 'firebase/auth';
import { Loader2, MailWarning } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

/**
 * Shown to landlords whose email address isn't verified: the publish gate
 * (POST /api/properties/publish) refuses to publish until it is, so bots with
 * throwaway addresses can't post listings.
 */
export function EmailVerificationNotice({ className, action = 'publish' }: { className?: string; action?: string }) {
  const { user } = useUser();
  const { toast } = useToast();
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState<'send' | 'check' | null>(null);

  if (!user || user.emailVerified || verified) return null;

  const resend = async () => {
    setBusy('send');
    try {
      await sendEmailVerification(user);
      toast({ title: 'Verification email sent', description: `Open the link we sent to ${user.email}, then come back and press "I've verified it".` });
    } catch (error) {
      const code = (error as { code?: string }).code;
      toast({
        variant: 'destructive',
        title: "Couldn't send the email",
        description: code === 'auth/too-many-requests' ? 'We sent one a moment ago. Check your inbox and spam folder, or try again in a few minutes.' : 'Please try again.',
      });
    } finally {
      setBusy(null);
    }
  };

  const check = async () => {
    setBusy('check');
    try {
      await reload(user);
      if (user.emailVerified) {
        await user.getIdToken(true); // the server reads "verified" from a fresh token
        setVerified(true);
        toast({ title: 'Email verified', description: `Thanks. You can ${action} now.` });
      } else {
        toast({ title: 'Not verified yet', description: 'Open the link in the email we sent, then try again.' });
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div role="status" className={cn('flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900 sm:flex-row sm:items-center', className)}>
      <MailWarning aria-hidden className="h-5 w-5 shrink-0" />
      <p className="flex-1">
        <span className="font-semibold">Verify your email to {action}.</span> We only show listings from landlords who have confirmed their email address
        {user.email ? <> (<span className="font-medium">{user.email}</span>)</> : null}. Open the link we emailed you.
      </p>
      <div className="flex shrink-0 gap-2">
        <Button type="button" size="sm" variant="outline" className="rounded-lg bg-background" onClick={() => void resend()} disabled={!!busy}>
          {busy === 'send' && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />} Resend verification email
        </Button>
        <Button type="button" size="sm" className="rounded-lg" onClick={() => void check()} disabled={!!busy}>
          {busy === 'check' && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />} I&apos;ve verified it
        </Button>
      </div>
    </div>
  );
}
