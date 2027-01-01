'use client';

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Star } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { landlordPayout } from '@/lib/money';
import { feePercent } from '@/lib/platform-fee';
import { leaseLengthText, monthlyInstalment } from '@/lib/rent';
import { photoLabelText, type ListingPhoto } from '@/lib/listing-photos';
import { MIN_LISTING_PHOTOS } from '@/lib/listing-images';
import { formatPrice } from '@/lib/utils';
import { parseRules } from '@/app/landlord/properties/[id]/edit/edit-utils';
import { PROPERTY_TYPES } from '@/types/property-types';
import type { PropertyForm } from '../../types';

const commissionPercent = feePercent(siteConfig.platformCommissionRate);

interface ReviewStepProps {
    form: PropertyForm;
    photos: ListingPhoto[];
    video?: string | null;
    /** Photos the automatic check flagged, by URL. */
    flagged: Record<string, string>;
    /** Jumps back to a wizard step (1-based) to change something. */
    onEditStep: (step: number) => void;
}

function Row({ label, children, onEdit }: { label: string; children: ReactNode; onEdit?: () => void }) {
    return (
        <div className="grid grid-cols-1 gap-1 border-b py-4 last:border-b-0 sm:grid-cols-[10rem_1fr_auto] sm:gap-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-sm">{children}</dd>
            {onEdit && (
                <button type="button" onClick={onEdit} className="justify-self-start text-xs font-semibold text-primary hover:underline sm:justify-self-end">
                    Change
                </button>
            )}
        </div>
    );
}

export const ReviewStep = ({ form, photos, video, flagged, onEditStep }: ReviewStepProps) => {
    const values = form.getValues();
    const currency = values.currency || 'NGN';
    const price = Number(values.price) || 0;
    const period = values.rentPeriod;
    const payout = landlordPayout(price, siteConfig.platformCommissionRate);
    const caution = Number(values.cautionFee) || 0;
    const instalment = period === 'year' ? monthlyInstalment({ price, rentPeriod: 'year', monthlyInstalments: values.monthlyInstalments === true }) : null;
    const typeLabel = PROPERTY_TYPES.find((t) => t.value === values.type)?.label ?? values.type ?? 'Not chosen';
    const address = [values.address, values.city, values.state, values.zip].filter((v) => v && String(v).trim()).join(', ');
    const rules = parseRules(values.rules || '');
    const flaggedCount = photos.filter((p) => flagged[p.url]).length;
    const ready = photos.length >= MIN_LISTING_PHOTOS && !!period;

    return (
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            <div className="space-y-2">
                <h2 className="font-headline text-xl font-bold tracking-tight sm:text-2xl">Review & publish</h2>
                <p className="text-sm text-muted-foreground">This is what students will see. Check it, then press Publish listing.</p>
            </div>

            {flaggedCount > 0 && (
                <div className="flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50/70 p-4 text-sm text-orange-900">
                    <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="flex-1">
                        {flaggedCount === 1 ? 'One photo' : `${flaggedCount} photos`} may not show the home. You can still publish, or replace{' '}
                        {flaggedCount === 1 ? 'it' : 'them'}.
                        <button type="button" onClick={() => onEditStep(5)} className="ml-1 font-semibold underline">
                            Check photos
                        </button>
                    </div>
                </div>
            )}

            <div className="rounded-xl border bg-card px-5">
                <dl>
                    <Row label="Title" onEdit={() => onEditStep(1)}>
                        <p className="font-semibold">{values.title || 'No title yet'}</p>
                        <p className="text-muted-foreground">
                            {typeLabel} · {values.bedrooms} bedroom{values.bedrooms === 1 ? '' : 's'} · {values.bathrooms} bathroom{values.bathrooms === 1 ? '' : 's'}
                        </p>
                    </Row>
                    <Row label="Rent" onEdit={() => onEditStep(1)}>
                        <p className="text-base font-bold text-primary">
                            {formatPrice(price, currency)}{' '}
                            <span className="text-sm font-normal text-muted-foreground">{period ? `per ${period}` : ''}</span>
                        </p>
                        {!period && <p className="text-destructive">Choose whether the rent is per month or per year.</p>}
                        {period === 'year' && (
                            <p className="text-muted-foreground">
                                {instalment !== null
                                    ? `Students can pay by the year or in monthly instalments of ${formatPrice(instalment, currency)}.`
                                    : 'Students pay the whole year at once (monthly instalments are off).'}
                            </p>
                        )}
                        {commissionPercent > 0 ? (
                            <p className="text-muted-foreground">
                                If paid through Lodger you receive <strong className="text-foreground">{formatPrice(payout.receives, currency)}</strong>
                                {period ? ` per ${period}` : ''} after Lodger&apos;s {commissionPercent}% fee ({formatPrice(payout.fee, currency)}). Rent paid
                                to you directly has no fee.
                            </p>
                        ) : (
                            <p className="text-muted-foreground">
                                No Lodger fee during launch. You receive the full rent
                                {price > 0 ? <> of <strong className="text-foreground">{formatPrice(payout.receives, currency)}</strong></> : null}
                                {period ? ` per ${period}` : ''}, whether it&apos;s paid through Lodger or to you directly.
                            </p>
                        )}
                    </Row>
                    <Row label="Caution fee" onEdit={() => onEditStep(1)}>
                        {caution > 0 ? `${formatPrice(caution, currency)} (refundable)` : 'None'}
                    </Row>
                    <Row label="Lease length" onEdit={() => onEditStep(1)}>
                        {leaseLengthText({ leaseMonths: Number(values.leaseMonths) || 12 })}
                    </Row>
                    <Row label="Address" onEdit={() => onEditStep(2)}>
                        <p>{address || 'No address yet'}</p>
                        {values.school && <p className="text-muted-foreground">Nearest campus: {values.school}</p>}
                        <p className="text-muted-foreground">{values.lat && values.lng ? 'Map pin set' : 'No map pin yet'}</p>
                    </Row>
                    <Row label="What's included" onEdit={() => onEditStep(3)}>
                        {values.amenities?.length ? (
                            <ul className="flex flex-wrap gap-1.5">
                                {values.amenities.map((a) => (
                                    <li key={a} className="rounded-full border px-2.5 py-0.5 text-xs">
                                        {a}
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            'Nothing ticked'
                        )}
                    </Row>
                    <Row label="House rules" onEdit={() => onEditStep(3)}>
                        {rules.length ? (
                            <ul className="list-disc space-y-0.5 pl-4">
                                {rules.map((r) => (
                                    <li key={r}>{r}</li>
                                ))}
                            </ul>
                        ) : (
                            'None'
                        )}
                    </Row>
                    <Row label="Lease" onEdit={() => onEditStep(4)}>
                        {values.leaseTemplate?.trim() ? 'Ready. Names and dates are filled in when you accept a student.' : 'No lease yet'}
                    </Row>
                    <Row label="Photos" onEdit={() => onEditStep(5)}>
                        <p className="mb-2">
                            {photos.length} photo{photos.length === 1 ? '' : 's'}
                            {video ? ' and a video' : ''}
                            {photos.length < MIN_LISTING_PHOTOS && <span className="text-destructive"> (at least {MIN_LISTING_PHOTOS} needed)</span>}
                        </p>
                        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                            {photos.map((photo, index) => (
                                <li key={photo.url} className="space-y-1">
                                    <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted">
                                        <img src={photo.url} alt={photoLabelText(photo.label)} className="h-full w-full object-cover" loading="lazy" />
                                        {index === 0 && (
                                            <span className="absolute left-1 top-1 flex items-center gap-0.5 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                                                <Star aria-hidden className="h-2.5 w-2.5 fill-current" /> Cover
                                            </span>
                                        )}
                                    </div>
                                    <p className="truncate text-xs text-muted-foreground">{photoLabelText(photo.label)}</p>
                                </li>
                            ))}
                        </ul>
                    </Row>
                    <Row label="Description" onEdit={() => onEditStep(6)}>
                        {values.description?.trim() ? (
                            <p className="whitespace-pre-line leading-relaxed">{values.description}</p>
                        ) : (
                            <p className="text-muted-foreground">No description yet. Students ask fewer questions when you describe the home.</p>
                        )}
                    </Row>
                </dl>
            </div>

            <div className="flex items-start gap-3 rounded-xl border bg-muted/40 p-4 text-sm">
                {ready ? (
                    <CheckCircle2 aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                    <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                )}
                <p>
                    {ready ? 'Ready to publish. ' : 'A few things are still missing (see above). '}
                    By publishing you confirm these details are true and agree to Lodger&apos;s Terms of Service.
                </p>
            </div>
        </motion.div>
    );
};
