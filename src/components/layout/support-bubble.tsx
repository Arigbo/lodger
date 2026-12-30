'use client';

import { usePathname } from 'next/navigation';
import { siteConfig } from '@/config/site';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { HelpCircle, Phone, MessageSquare } from "lucide-react";

/** Floating help button for public pages (dashboards offer help in the account menu). */
export function SupportBubble() {
    const pathname = usePathname();
    if (pathname.startsWith("/student") || pathname.startsWith("/landlord")) return null;
    // Listing pages have a bar of action buttons along the bottom on phones; don't cover it.
    const hasBottomBar = /^\/properties\/[^/]+$/.test(pathname);

    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button
                    size="icon"
                    // Below sheets and dialogs (z-50), so it never sits on their buttons.
                    className={`fixed bottom-4 right-4 z-40 h-12 w-12 rounded-full shadow-lg transition-transform duration-200 hover:scale-105 active:scale-95 sm:bottom-6 sm:right-6 ${hasBottomBar ? "hidden lg:inline-flex" : ""}`}
                    aria-label="Contact Support"
                >
                    <HelpCircle className="h-6 w-6" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="text-2xl font-bold">How can we help?</DialogTitle>
                    <DialogDescription>
                        Reach out to us through any of our support channels below.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <Button
                        variant="outline"
                        className="h-16 justify-start gap-4 text-lg font-semibold bg-green-50 border-green-200 hover:bg-green-100 dark:bg-green-900/10 dark:border-green-800"
                        asChild
                    >
                        <a href={siteConfig.supportWhatsApp} target="_blank" rel="noopener noreferrer">
                            <MessageSquare className="h-6 w-6 text-green-600" />
                            Whatsapp: 08109432202
                        </a>
                    </Button>
                    <Button
                        variant="outline"
                        className="h-16 justify-start gap-4 text-lg font-semibold bg-blue-50 border-blue-200 hover:bg-blue-100 dark:bg-blue-900/10 dark:border-blue-800"
                        asChild
                    >
                        <a href={`tel:${siteConfig.supportPhone}`}>
                            <Phone className="h-6 w-6 text-blue-600" />
                            Phone: 08109432202
                        </a>
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
