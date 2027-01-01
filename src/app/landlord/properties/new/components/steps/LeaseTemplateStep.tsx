'use client';

import { useState } from 'react';
import {
    FormField,
    FormItem,
    FormLabel,
    FormControl,
    FormMessage,
    FormDescription
} from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Eye, FileText, Wand2 } from 'lucide-react';
import { generateLeaseTextForTemplate } from '@/app/landlord/properties/new/utils';
import { parseRules } from '@/app/landlord/properties/[id]/edit/edit-utils';
import { generateLeaseText } from '@/lib/lease';
import { acceptsMonthlyInstalments } from '@/lib/rent';
import type { Property, UserWithContact } from '@/types';
import type { PropertyForm } from "../../types";

interface LeaseTemplateStepProps {
    form: PropertyForm;
    /** The landlord's name as it will appear on the lease. */
    landlordName?: string;
}

/** The lease as a student would get it, filled from what the landlord has entered so far. */
function previewLease(form: PropertyForm, landlordName: string): string {
    const v = form.getValues();
    const property = {
        id: 'preview',
        title: v.title,
        price: Number(v.price) || 0,
        currency: v.currency || 'NGN',
        rentPeriod: v.rentPeriod,
        monthlyInstalments: acceptsMonthlyInstalments(v),
        cautionFee: Number(v.cautionFee) || null,
        leaseMonths: Number(v.leaseMonths) || 12,
        location: { address: v.address, city: v.city, state: v.state, country: v.country, zip: v.zip ?? '' },
        amenities: v.amenities ?? [],
        rules: parseRules(v.rules || ''),
    } as unknown as Property;
    return generateLeaseText(v.leaseTemplate || '', {
        landlord: { name: landlordName } as UserWithContact,
        tenant: { name: "[the student's name]" } as UserWithContact,
        property,
    });
}

export const LeaseTemplateStep = ({ form, landlordName }: LeaseTemplateStepProps) => {
    const [showPreview, setShowPreview] = useState(false);
    const handleGenerateTemplate = () => {
        const current = form.getValues('leaseTemplate')?.trim();
        const template = generateLeaseTextForTemplate();
        if (current && current !== template.trim() && !window.confirm('Replace your lease with the standard Lodger lease?')) return;
        form.setValue('leaseTemplate', template, { shouldDirty: true, shouldValidate: true });
        setShowPreview(true);
    };
    const hasTemplate = !!form.watch('leaseTemplate')?.trim();

    return (
        <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-8"
        >
            <div className="space-y-2">
                <h2 className="font-headline text-xl font-bold tracking-tight sm:text-2xl">
                    Lease template
                </h2>
                <p className="text-sm text-muted-foreground">
                    The lease students review and sign when you accept their request. Start from Lodger&apos;s standard lease, or paste your own.
                </p>
            </div>

            <FormField
                control={form.control}
                name="leaseTemplate"
                render={({ field }) => (
                    <FormItem className="space-y-4">
                        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                            <FormLabel>Lease agreement</FormLabel>
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={handleGenerateTemplate}
                                    className="h-10 rounded-full border-primary/20 bg-primary/5 px-5 text-xs font-semibold text-primary hover:border-primary hover:bg-primary/10"
                                >
                                    <Wand2 className="mr-2 h-3.5 w-3.5" />
                                    Use the standard lease
                                </Button>
                                {hasTemplate && (
                                    <Button type="button" variant="ghost" size="sm" className="h-10 rounded-full text-xs" onClick={() => setShowPreview((s) => !s)}>
                                        <Eye className="mr-2 h-3.5 w-3.5" />
                                        {showPreview ? 'Edit the wording' : 'Preview with my details'}
                                    </Button>
                                )}
                            </div>
                        </div>
                        {showPreview && hasTemplate ? (
                            <div className="space-y-2">
                                <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                                    This is how the lease reads with your listing&apos;s details. The student&apos;s name and the dates are filled in when you
                                    accept a request; the dates here are an example.
                                </p>
                                <pre className="max-h-[450px] overflow-auto whitespace-pre-wrap rounded-xl border bg-background p-5 font-mono text-xs leading-loose">
                                    {previewLease(form, landlordName || 'You')}
                                </pre>
                            </div>
                        ) : (
                            <FormControl>
                                <div className="relative group/editor">
                                    <Textarea
                                        {...field}
                                        placeholder="Paste your lease agreement here, or press “Use the standard lease”."
                                        className="min-h-[450px] resize-none rounded-xl border border-foreground/5 bg-transparent p-5 font-mono text-xs leading-loose shadow-inner focus-visible:border-primary/20 md:text-xs"
                                    />
                                    <div className="pointer-events-none absolute bottom-6 right-6 p-4 opacity-5">
                                        <FileText className="h-12 w-12" />
                                    </div>
                                </div>
                            </FormControl>
                        )}
                        <FormDescription className="text-xs text-muted-foreground">
                            Words in <span className="text-primary">{"{{DOUBLE_BRACES}}"}</span> are filled in for you: your name, the address, rent,
                            caution fee, amenities and rules from this listing, and the student&apos;s name and dates when you send the lease. Use
                            “Preview with my details” to see the result.
                        </FormDescription>
                        <FormMessage />
                    </FormItem>
                )}
            />
        </motion.div>
    );
};
