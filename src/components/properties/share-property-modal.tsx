'use client';

import { useState } from 'react';
import { Check, Copy, Facebook, MessageCircle, Share2, Twitter } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { siteConfig } from '@/config/site';

interface SharePropertyModalProps {
    isOpen: boolean;
    onClose: () => void;
    propertyId: string;
    propertyTitle: string;
    /** Set right after a landlord publishes, to congratulate them. */
    justPublished?: boolean;
}

/** The public link, on the real site address when one is configured (never localhost in production). */
function publicUrl(propertyId: string) {
    const isLocal = (url: string) => /localhost|127\.0\.0\.1/.test(url);
    const base = !isLocal(siteConfig.url) || typeof window === 'undefined' ? siteConfig.url : window.location.origin;
    return `${base}/properties/${propertyId}`;
}

async function copyText(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        // Older phones and some in-app browsers: fall back to selecting the text.
        const field = document.createElement('textarea');
        field.value = text;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        const ok = document.execCommand('copy');
        field.remove();
        return ok;
    }
}

export function SharePropertyModal({ isOpen, onClose, propertyId, propertyTitle, justPublished = false }: SharePropertyModalProps) {
    const [copied, setCopied] = useState(false);
    const { toast } = useToast();
    const url = publicUrl(propertyId);
    const message = `${propertyTitle} on Lodger: ${url}`;
    const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

    const handleCopy = async () => {
        if (await copyText(url)) {
            setCopied(true);
            toast({ description: 'Link copied. Paste it anywhere.' });
            setTimeout(() => setCopied(false), 2000);
        } else {
            toast({ variant: 'destructive', description: "Couldn't copy. Press and hold the link to copy it yourself." });
        }
    };

    const open = (shareUrl: string) => window.open(shareUrl, '_blank', 'noopener,noreferrer');

    return (
        <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="w-[95vw] rounded-2xl sm:max-w-md">
                <div className="space-y-1.5 pr-6">
                    <DialogTitle className="text-xl font-bold tracking-tight">
                        {justPublished ? 'Your listing is live' : 'Share this home'}
                    </DialogTitle>
                    <DialogDescription>
                        {justPublished
                            ? `Students can now find "${propertyTitle}". Share it in your WhatsApp groups to get requests sooner.`
                            : `Send "${propertyTitle}" to a friend, roommate or parent.`}
                    </DialogDescription>
                </div>

                <Button
                    className="h-12 w-full rounded-xl bg-[#25D366] text-white hover:bg-[#1ebe5b]"
                    onClick={() => open(`https://wa.me/?text=${encodeURIComponent(message)}`)}
                >
                    <MessageCircle aria-hidden className="mr-2 h-5 w-5" /> Share on WhatsApp
                </Button>

                <div className="space-y-2">
                    <label htmlFor="share-link" className="text-sm font-medium">
                        Link
                    </label>
                    <div className="flex gap-2">
                        <Input id="share-link" value={url} readOnly onFocus={(e) => e.currentTarget.select()} className="h-11 rounded-xl text-xs" />
                        <Button onClick={handleCopy} className="h-11 shrink-0 rounded-xl" variant="outline">
                            {copied ? <Check aria-hidden className="mr-1.5 h-4 w-4" /> : <Copy aria-hidden className="mr-1.5 h-4 w-4" />}
                            {copied ? 'Copied' : 'Copy'}
                        </Button>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    {canNativeShare && (
                        <Button
                            variant="outline"
                            className="rounded-xl"
                            onClick={() => navigator.share({ title: propertyTitle, text: `${propertyTitle} on Lodger`, url }).catch(() => {})}
                        >
                            <Share2 aria-hidden className="mr-1.5 h-4 w-4" /> More apps
                        </Button>
                    )}
                    <Button
                        variant="outline"
                        className="rounded-xl"
                        onClick={() => open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(`${propertyTitle} on Lodger`)}&url=${encodeURIComponent(url)}`)}
                    >
                        <Twitter aria-hidden className="mr-1.5 h-4 w-4" /> X
                    </Button>
                    <Button variant="outline" className="rounded-xl" onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`)}>
                        <Facebook aria-hidden className="mr-1.5 h-4 w-4" /> Facebook
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
