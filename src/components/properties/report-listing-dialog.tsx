'use client';

import { useState } from 'react';
import { Flag, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { apiPost } from '@/lib/api-client';
import { LISTING_REPORT_REASONS, MAX_REPORT_NOTE, type ListingReportReason } from '@/lib/listing-reports';

/** "Report this listing": on every listing page and in chats about a listing. */
export function ReportListingDialog({
  open,
  onClose,
  property,
  source = 'listing',
}: {
  open: boolean;
  onClose: () => void;
  property: { id: string; title: string };
  source?: 'listing' | 'chat';
}) {
  const { toast } = useToast();
  const [reason, setReason] = useState<ListingReportReason | ''>('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (!reason) {
      toast({ variant: 'destructive', description: 'Choose a reason.' });
      return;
    }
    setSending(true);
    try {
      const result = await apiPost<{ alreadyReported?: boolean }>('/api/reports', { propertyId: property.id, reason, note, source });
      toast({
        title: result.alreadyReported ? 'Already reported' : 'Thanks, we got your report',
        description: result.alreadyReported
          ? "You've already reported this listing. We're looking into it."
          : "A person reviews every report, usually within 24 hours. The landlord isn't told who sent it.",
      });
      setReason('');
      setNote('');
      onClose();
    } catch (error) {
      toast({ variant: 'destructive', title: "Couldn't send the report", description: (error as Error).message || 'Please try again.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="w-[95vw] rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag aria-hidden className="h-5 w-5 text-destructive" /> Report this listing
          </DialogTitle>
          <DialogDescription>
            What&apos;s wrong with <span className="font-semibold text-foreground">{property.title}</span>? The landlord isn&apos;t told who reported it.
          </DialogDescription>
        </DialogHeader>
        <RadioGroup value={reason} onValueChange={(v) => setReason(v as ListingReportReason)} className="gap-2">
          {LISTING_REPORT_REASONS.map((r) => (
            <Label key={r.value} htmlFor={`report-${r.value}`} className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 font-normal has-[:checked]:border-primary">
              <RadioGroupItem id={`report-${r.value}`} value={r.value} /> {r.label}
            </Label>
          ))}
        </RadioGroup>
        <div className="space-y-1.5">
          <Label htmlFor="report-note">Anything else? (optional)</Label>
          <Textarea
            id="report-note"
            value={note}
            maxLength={MAX_REPORT_NOTE}
            onChange={(e) => setNote(e.target.value)}
            placeholder="For example, what the landlord asked you to pay, or where you saw these photos before."
            className="min-h-24 rounded-xl"
          />
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" onClick={onClose} disabled={sending}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => void submit()} disabled={sending || !reason}>
            {sending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Send report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
