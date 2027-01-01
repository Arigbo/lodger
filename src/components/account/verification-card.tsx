'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Clock, FileUp, Loader2, ShieldAlert } from 'lucide-react';
import { collection, query, where } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { EmailVerificationNotice } from '@/components/account/email-verification-notice';
import { VerifiedLandlordBadge } from '@/components/properties/verified-landlord-badge';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { apiPost } from '@/lib/api-client';
import { VERIFICATION_DOCUMENT_TYPES, type VerificationDocumentType, type VerificationRequest } from '@/lib/landlord-verification';
import { uploadVerificationFile } from '@/lib/media/upload-private';
import type { OwnUserProfile } from '@/types';

/**
 * "Get verified": a landlord uploads one ownership or authority document and
 * a photo taken at the property; an admin checks them in lodger-admin. The
 * files are stored privately and deleted after the decision.
 */
export function VerificationCard({ profile }: { profile: OwnUserProfile }) {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const requestsQuery = useMemoFirebase(
    () => (user ? query(collection(firestore, 'verificationRequests'), where('userId', '==', user.uid)) : null),
    [firestore, user],
  );
  const { data: requests, isLoading } = useCollection<VerificationRequest>(requestsQuery);
  const latest = useMemo(() => [...(requests ?? [])].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0], [requests]);

  const [documentType, setDocumentType] = useState<VerificationDocumentType | ''>('');
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [step, setStep] = useState<'idle' | 'uploading' | 'sending'>('idle');
  const [formOpen, setFormOpen] = useState(false);

  const checkedAt = profile.verifiedLandlord?.checkedAt;
  if (checkedAt) {
    return (
      <div className="space-y-2 text-sm">
        <VerifiedLandlordBadge checkedAt={checkedAt} />
        <p className="text-muted-foreground">
          Students see this badge on your listings and profile. <Link href="/verified-landlords" className="underline underline-offset-2">What we checked</Link>.
        </p>
      </div>
    );
  }
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (latest?.status === 'pending') {
    return (
      <p className="flex gap-2 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-sm text-sky-900">
        <Clock aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
        We&apos;re checking your documents, usually within 24 hours. You&apos;ll get a notification when it&apos;s done.
      </p>
    );
  }

  const submit = async () => {
    if (!documentType || !documentFile || !photoFile) {
      toast({ variant: 'destructive', description: 'Choose the document type, the document and a photo taken at the property.' });
      return;
    }
    try {
      setStep('uploading');
      const [document, propertyPhoto] = await Promise.all([uploadVerificationFile(documentFile, 'document'), uploadVerificationFile(photoFile, 'property-photo')]);
      setStep('sending');
      await apiPost('/api/verification/submit', { documentType, document, propertyPhoto, note });
      toast({ title: 'Sent for checking', description: "We'll check your documents, usually within 24 hours." });
      setFormOpen(false);
    } catch (error) {
      toast({ variant: 'destructive', title: "Couldn't send your documents", description: (error as Error).message || 'Please try again.' });
    } finally {
      setStep('idle');
    }
  };

  return (
    <div className="space-y-4 text-sm">
      {latest?.status === 'rejected' && (
        <p className="flex gap-2 rounded-xl border border-red-200 bg-red-50/70 p-3 text-red-900">
          <ShieldAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <span className="font-semibold">We couldn&apos;t verify you last time</span>
            {latest.reason ? `: ${latest.reason}` : '.'} You can send new documents.
          </span>
        </p>
      )}
      <p className="text-muted-foreground">
        Show students you own the home or are allowed to rent it out. Send <strong>one document</strong> (a utility bill, ownership or tenancy paper, or a
        caretaker&apos;s authority letter from the owner) and <strong>a photo you take at the property</strong>. A person checks them, usually within 24
        hours. Your files are stored privately, seen only by the Lodger reviewer, and deleted after the check. You then get the{' '}
        <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
          <BadgeCheck aria-hidden className="h-3.5 w-3.5" /> Verified landlord
        </span>{' '}
        badge.
      </p>
      {!formOpen ? (
        <Button type="button" className="rounded-lg" onClick={() => setFormOpen(true)}>
          <FileUp className="mr-1.5 h-4 w-4" /> Get verified
        </Button>
      ) : (
        <div className="space-y-4 rounded-2xl border p-4">
          <EmailVerificationNotice action="get verified" />
          <div className="space-y-1.5">
            <Label htmlFor="verification-type">Document</Label>
            <Select value={documentType} onValueChange={(v) => setDocumentType(v as VerificationDocumentType)}>
              <SelectTrigger id="verification-type" className="rounded-lg">
                <SelectValue placeholder="Choose what you're sending" />
              </SelectTrigger>
              <SelectContent>
                {VERIFICATION_DOCUMENT_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="verification-document">The document (photo or PDF, up to 10 MB)</Label>
            <Input id="verification-document" type="file" accept="image/*,application/pdf" onChange={(e) => setDocumentFile(e.target.files?.[0] ?? null)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="verification-photo">A photo you take at the property now (for example the gate or building with its number)</Label>
            <Input id="verification-photo" type="file" accept="image/*" capture="environment" onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="verification-note">Anything the reviewer should know? (optional)</Label>
            <Textarea id="verification-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="min-h-20 rounded-lg" />
          </div>
          <div className="flex gap-2">
            <Button type="button" className="rounded-lg" onClick={() => void submit()} disabled={step !== 'idle'}>
              {step !== 'idle' && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {step === 'uploading' ? 'Uploading privately…' : step === 'sending' ? 'Sending…' : 'Send for checking'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setFormOpen(false)} disabled={step !== 'idle'}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
