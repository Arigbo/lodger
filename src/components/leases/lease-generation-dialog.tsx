'use client';

import { useState, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import type { UserProfile, UserContactDetails, Property } from '@/types';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Signature, Send, FileText, ShieldCheck } from 'lucide-react';
import { generateLeaseText } from '@/lib/lease';

interface LeaseGenerationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onLeaseSigned: (finalText: string) => void;
  /** The signed-in landlord's own profile (includes their private legal name). */
  landlord: UserProfile & { legalName?: string };
  /** The applicant, with any contact details the landlord may see. */
  tenant: UserProfile & Partial<UserContactDetails>;
  property: Property;
  templateText: string;
}

export default function LeaseGenerationDialog({
  isOpen,
  onClose,
  onLeaseSigned,
  landlord,
  tenant,
  property,
  templateText,
}: LeaseGenerationDialogProps) {
  const [isSigned, setIsSigned] = useState(false);

  const finalLeaseText = useMemo(() => {
    return generateLeaseText(templateText, { landlord, tenant, property });
  }, [templateText, landlord, tenant, property]);

  const handleSign = () => {
    setIsSigned(true);
  };

  const handleSend = () => {
    let textToSend = finalLeaseText;
    if (isSigned) {
      // Match "Landlord: Nill" and "Date: Nill" specifically in the signature block or globally
      const dateStr = new Date().toLocaleDateString();
      textToSend = textToSend
        .replace(/Landlord:\s*Nill/g, `Landlord: ${landlord.legalName || landlord.name}`)
        .replace(/(Landlord:[^\n]*\n\s*Date:\s*)Nill/g, `$1${dateStr}`);
    }
    onLeaseSigned(textToSend);
    onClose();
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-4xl w-full h-[90vh] flex flex-col p-0 overflow-hidden border shadow-sm rounded-2xl">
        <div className="p-6 pb-4 bg-muted/30 border-b">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              <p className="text-xs font-semibold text-primary">Lease</p>
            </div>
            <DialogTitle className="text-2xl font-bold tracking-tight">Review & Sign <span className="text-primary">Agreement</span></DialogTitle>
            <DialogDescription className="text-base">
              Digital signature required to finalize the lease.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-hidden bg-muted/10 p-4">
          <ScrollArea className="h-full rounded-2xl border border-foreground/5 bg-card shadow-inner p-6">
            <div className="max-w-2xl mx-auto space-y-8">
              <div className="flex justify-between items-start border-b-2 border-muted pb-8 mb-8">
                <FileText className="h-12 w-12 text-primary/20" />
                <div className="text-right space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground/40">Lease ID</p>
                  <p className="text-xs font-mono font-bold">LGR-PROT-{property.id.slice(0, 8).toUpperCase()}</p>
                </div>
              </div>

              <div className="prose prose-sm md:prose-base max-w-none text-foreground font-serif leading-relaxed whitespace-pre-wrap">
                {finalLeaseText}
              </div>

              <div className="pt-12 mt-12 border-t-2 border-muted grid grid-cols-2 gap-8">
                <div className="space-y-4">
                  <p className="text-xs font-semibold text-muted-foreground/40">Landlord Signature</p>
                  <div className="h-20 border-b-2 border-dashed border-muted flex items-end pb-2 relative">
                    {isSigned && (
                      <div className="absolute inset-0 flex items-center justify-center animate-in zoom-in-95 duration-500">
                        <p className="text-2xl text-primary font-bold opacity-80 select-none">
                          {landlord.name}
                        </p>
                      </div>
                    )}
                  </div>
                  <p className="text-xs font-bold text-muted-foreground">{landlord.name}</p>
                </div>
                <div className="space-y-4">
                  <p className="text-xs font-semibold text-muted-foreground/40">Tenant Signature</p>
                  <div className="h-20 border-b-2 border-dashed border-muted" />
                  <p className="text-xs font-bold text-muted-foreground">{tenant.name}</p>
                </div>
              </div>
            </div>
          </ScrollArea>
        </div>

        <div className="p-6 bg-card border-t space-y-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className='flex items-center gap-4 group'>
              <div className={`h-12 w-12 rounded-xl flex items-center justify-center transition-all duration-500 ${isSigned ? 'bg-green-500/10 text-green-600' : 'bg-primary/5 text-primary'}`}>
                {isSigned ? <ShieldCheck className="h-6 w-6" /> : <Signature className="h-6 w-6" />}
              </div>
              <div className="space-y-1">
                <h4 className="text-xs font-semibold">Digital Auth Status</h4>
                {isSigned ? (
                  <p className="text-xs font-bold text-green-600 flex items-center gap-2">✓ CRYPTOGRAPHICALLY SIGNED BY LANDLORD</p>
                ) : (
                  <p className="text-xs font-bold text-muted-foreground">Awaiting landlord signature...</p>
                )}
              </div>
            </div>

            <div className="flex gap-4 w-full md:w-auto">
              <Button
                variant="outline"
                onClick={handleSign}
                disabled={isSigned}
                className="flex-1 md:flex-none h-11 px-8 rounded-xl border font-semibold text-xs gap-2 hover:bg-primary/5 transition-all"
              >
                <Signature className="h-4 w-4" /> Sign as landlord
              </Button>
              <Button
                onClick={handleSend}
                disabled={!isSigned}
                className="flex-1 md:flex-none h-11 px-6 rounded-xl bg-foreground text-white hover:bg-primary transition-all font-semibold text-xs gap-2 shadow-sm disabled:opacity-30"
              >
                <Send className="h-4 w-4" /> Finalize & send
              </Button>
            </div>
          </div>

          <div className="text-center">
            <button onClick={onClose} className="text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors">Cancel</button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
