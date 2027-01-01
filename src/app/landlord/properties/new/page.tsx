'use client';

import { Suspense, useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type FieldErrors } from 'react-hook-form';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import { collection, doc, getDoc, setDoc } from 'firebase/firestore';

// UI Components
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import {
    ArrowLeft,
    ArrowRight,
    Copy,
    Loader2,
    CheckCircle2,
    Clock,
    FileQuestion,
    PartyPopper,
    Save,
    ShieldAlert,
} from 'lucide-react';
import { EmptyState, PageHeader, PageSkeleton } from '@/components/dashboard';
import { Progress } from '@/components/ui/progress';
import { toDate } from '@/lib/dates';
import { compressImage } from '@/lib/media/compress-image';
import { deleteMedia, uploadMedia } from '@/lib/media/upload-media';
import { toDraftValues, draftValuesFromProperty, type DraftValues, type PropertyDraft } from '@/lib/property-drafts';
import { MIN_LISTING_PHOTOS } from '@/lib/listing-images';
import { addPhotos, draftPhotos, makeCover, MAX_LISTING_PHOTOS, suggestedLabel, type ListingPhoto, type PhotoLabel } from '@/lib/listing-photos';
import { describeSaveError } from '@/lib/save-errors';
import { acceptsMonthlyInstalments } from '@/lib/rent';

// Hooks & Firebase
import { useFirestore, useUser, useDoc, useMemoFirebase } from '@/firebase';
import { moderateAndUpload } from '@/firebase/storage';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { getCurrencyByCountry } from '@/lib/currencies';

// Local Components & Constants
import { steps, MAX_VIDEO_SIZE } from '@/app/landlord/properties/new/constants';
import { formSchema, type FormValues } from '@/app/landlord/properties/new/schemas';
import { StepNavigation } from '@/app/landlord/properties/new/components/step-navigation';
import { BasicInfoStep } from '@/app/landlord/properties/new/components/steps/BasicInfoStep';
import { LocationStep } from '@/app/landlord/properties/new/components/steps/LocationStep';
import { AmenitiesStep } from '@/app/landlord/properties/new/components/steps/AmenitiesStep';
import { LeaseTemplateStep } from '@/app/landlord/properties/new/components/steps/LeaseTemplateStep';
import { MediaUploadStep, type PendingUpload } from '@/app/landlord/properties/new/components/steps/MediaUploadStep';
import { AIStep } from '@/app/landlord/properties/new/components/steps/AIStep';
import { ReviewStep } from '@/app/landlord/properties/new/components/steps/ReviewStep';

// Types
import type { Property, UserProfile } from '@/types';
import { authHeaders } from "@/lib/api-client";
import { isEmailNotVerifiedError, publishListing } from '@/lib/listing-publish-client';
import type { ModerationStatus } from '@/lib/listing-moderation';
import { EmailVerificationNotice } from '@/components/account/email-verification-notice';

/** How the wizard starts: a saved draft, a copy of a published listing, or blank. */
type WizardStart = {
    draft: PropertyDraft | null;
    copyOf?: { id: string; title: string; values: DraftValues };
};

/** Re-renders every `ms` so "saved 2 minutes ago" stays true. */
function useNow(ms: number) {
    const [, setTick] = useState(0);
    useEffect(() => {
        const id = setInterval(() => setTick((t) => t + 1), ms);
        return () => clearInterval(id);
    }, [ms]);
}

/** The wizard step that collects photos (see constants.ts). */
const MEDIA_STEP = steps.findIndex((s) => s.name === 'Media') + 1;
const LOCATION_STEP = steps.findIndex((s) => s.name === 'Location') + 1;
/** Uploads at once; more than this is slow on mobile data. */
const UPLOAD_CONCURRENCY = 3;

function PropertyWizard({ draft, copyOf }: WizardStart) {
    const [currentStep, setCurrentStep] = useState(draft?.step ?? 1);
    const stepRef = useRef(currentStep);
    useEffect(() => {
        stepRef.current = currentStep;
    }, [currentStep]);
    const [draftId, setDraftId] = useState<string | null>(draft?.id ?? null);
    const draftIdRef = useRef<string | null>(draft?.id ?? null);
    /** True once the draft document exists in Firestore. */
    const persistedRef = useRef(!!draft);
    const createdAtRef = useRef<string | null>(draft ? (toDate(draft.createdAt)?.toISOString() ?? null) : null);

    const [photos, setPhotosState] = useState<ListingPhoto[]>(() => draftPhotos(draft?.media));
    const photosRef = useRef(photos);
    const setPhotos = (next: ListingPhoto[]) => {
        photosRef.current = next;
        setPhotosState(next);
    };
    const [videoUrl, setVideoUrlState] = useState<string | null>(draft?.media?.video || null);
    const videoRef = useRef(videoUrl);
    const setVideoUrl = (next: string | null) => {
        videoRef.current = next;
        setVideoUrlState(next);
    };
    const [uploading, setUploading] = useState<PendingUpload[]>([]);
    const [videoUploading, setVideoUploading] = useState(false);
    const [flagged, setFlagged] = useState<Record<string, string>>({});

    const [showPhotoError, setShowPhotoError] = useState(false);
    const [showPinError, setShowPinError] = useState(false);
    const [lastSavedAt, setLastSavedAt] = useState<Date | null>(draft ? toDate(draft.updatedAt) : null);
    const [isSavingDraft, setIsSavingDraft] = useState(false);
    const totalSteps = steps.length;
    const router = useRouter();
    const firestore = useFirestore();
    const { user } = useUser();
    const { toast } = useToast();
    useNow(30_000);

    const [isSubmitting, setIsSubmitting] = useState(false);
    /** Guards against a double-click creating two listings. */
    const publishingRef = useRef(false);
    const [published, setPublished] = useState<{ id: string; title: string; status: ModerationStatus; reasons: string[] } | null>(null);
    /** Set when the server refused to publish because the email isn't verified. */
    const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
    const [isGeneratingDescription, setIsGeneratingDescription] = useState(false);
    const [hasPrefilled, setHasPrefilled] = useState(!!draft || !!copyOf);

    const userDocRef = useMemoFirebase(() => user ? doc(firestore, 'users', user.uid) : null, [user, firestore]);
    const { data: userProfile } = useDoc<UserProfile>(userDocRef);

    // Refs for circular dependency guards (Nigeria context)
    const isUpdatingType = useRef(false);
    const isUpdatingBedrooms = useRef(false);

    const form = useForm<FormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            title: '',
            description: '',
            price: 0,
            address: '',
            country: '',
            city: '',
            state: '',
            zip: '',
            school: '',
            bedrooms: 1,
            bathrooms: 1,
            amenities: [],
            rules: '',
            leaseTemplate: '',
            currency: 'NGN',
            // rentPeriod has no default: the landlord chooses monthly or yearly.
            monthlyInstalments: false,
            cautionFee: '',
            leaseMonths: 12,
            // Empty strings (not undefined) keep the coordinate inputs controlled.
            lat: '',
            lng: '',
            ...(copyOf?.values ?? {}),
            ...(draft?.values ?? {}),
        },
    });

    // --- Side Effects ---

    // Prefill from user profile (Nigeria when they haven't said).
    useEffect(() => {
        if (userProfile && !hasPrefilled) {
            const currentValues = form.getValues();
            if (!currentValues.city && !currentValues.state) {
                form.reset({
                    ...currentValues,
                    country: currentValues.country || userProfile.country || 'Nigeria',
                    state: userProfile.state || '',
                    city: userProfile.city || '',
                });
            }
            setHasPrefilled(true);
        }
    }, [userProfile, hasPrefilled, form]);

    // Currency by country
    const selectedCountry = form.watch('country');
    useEffect(() => {
        if (selectedCountry) {
            const currency = getCurrencyByCountry(selectedCountry);
            if (form.getValues('currency') !== currency) {
                form.setValue('currency', currency);
            }
        }
    }, [selectedCountry, form]);

    // Nigeria-specific logic (Bedrooms <-> Type)
    const selectedBedrooms = form.watch('bedrooms');
    const selectedType = form.watch('type');

    useEffect(() => {
        if (isUpdatingBedrooms.current) return;
        if (selectedCountry === 'Nigeria' || selectedCountry === 'NG') {
            if (selectedBedrooms === 1 && (selectedType === 'Flat' || !selectedType)) {
                isUpdatingType.current = true;
                form.setValue('type', 'Self Contain');
                setTimeout(() => { isUpdatingType.current = false; }, 0);
            } else if (selectedBedrooms > 1 && selectedType === 'Self Contain') {
                isUpdatingType.current = true;
                form.setValue('type', 'Flat');
                setTimeout(() => { isUpdatingType.current = false; }, 0);
            }
        }
    }, [selectedBedrooms, selectedCountry, selectedType, form]);

    useEffect(() => {
        if (isUpdatingType.current) return;
        if (selectedType === 'Self Contain' && selectedBedrooms !== 1) {
            isUpdatingBedrooms.current = true;
            form.setValue('bedrooms', 1);
            setTimeout(() => { isUpdatingBedrooms.current = false; }, 0);
        }
    }, [selectedType, selectedBedrooms, form]);

    // --- Saving ---

    /** The draft's id, made up front so photos can upload into its folder. */
    const ensureDraftId = () => {
        if (!draftIdRef.current) {
            draftIdRef.current = doc(collection(firestore, 'propertyDrafts')).id;
            setDraftId(draftIdRef.current);
        }
        return draftIdRef.current;
    };

    /** Writes the form, photos and video to the draft. Never throws. */
    const writeDraft = async ({ silent, step }: { silent: boolean; step?: number }): Promise<boolean> => {
        if (!user) return false;
        setIsSavingDraft(true);
        try {
            const values = form.getValues();
            const id = ensureDraftId();
            const now = new Date().toISOString();
            createdAtRef.current ??= now;
            // A full write (not a merge), so removed photos stay removed.
            await setDoc(doc(firestore, 'propertyDrafts', id), {
                id,
                landlordId: user.uid,
                title: values.title?.trim() || 'Untitled listing',
                step: step ?? stepRef.current,
                values: toDraftValues(values),
                media: { photos: photosRef.current, video: videoRef.current ?? null },
                createdAt: createdAtRef.current,
                updatedAt: now,
            });
            // Mark what was saved as clean (anything typed since stays "unsaved").
            form.reset(values, { keepValues: true, keepErrors: true, keepTouched: true, keepIsSubmitted: true, keepSubmitCount: true });
            setLastSavedAt(new Date());
            if (!persistedRef.current) {
                persistedRef.current = true;
                window.history.replaceState(null, '', `/landlord/properties/new?draft=${id}`);
            }
            if (!silent) toast({ title: 'Draft saved', description: 'Find it any time under Properties → Drafts.' });
            return true;
        } catch (error) {
            console.error('Save draft failed:', error);
            toast({ variant: 'destructive', ...describeSaveError(error, silent ? 'save your progress' : 'save your draft') });
            return false;
        } finally {
            setIsSavingDraft(false);
        }
    };

    // Saves run one after another; a save asked for while one is running is
    // merged into the next, which always writes the latest photos and text.
    const saveChainRef = useRef<Promise<boolean>>(Promise.resolve(true));
    const queuedSaveRef = useRef<{ silent: boolean; step?: number } | null>(null);
    const saveDraft = useCallback(
        ({ silent = false, step }: { silent?: boolean; step?: number } = {}): Promise<boolean> => {
            if (queuedSaveRef.current) {
                queuedSaveRef.current = { silent: queuedSaveRef.current.silent && silent, step: step ?? queuedSaveRef.current.step };
                return saveChainRef.current;
            }
            queuedSaveRef.current = { silent, step };
            saveChainRef.current = saveChainRef.current.then(() => {
                const options = queuedSaveRef.current ?? { silent: true };
                queuedSaveRef.current = null;
                return writeDraft(options);
            });
            return saveChainRef.current;
        },
        // writeDraft reads everything through refs and the form.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [user, firestore],
    );

    // Once a draft exists, keep it up to date as the landlord types (e.g. the
    // description), so a crash or sign-out never loses their words.
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const subscription = form.watch((_values, { name }) => {
            // `name` is empty for resets, including the one after each save.
            if (!name || !persistedRef.current || publishingRef.current) return;
            clearTimeout(timer);
            timer = setTimeout(() => void saveDraft({ silent: true }), 3000);
        });
        return () => {
            clearTimeout(timer);
            subscription.unsubscribe();
        };
    }, [form, saveDraft]);

    // --- Photos & video: uploaded as soon as they're chosen ---

    const handleAddPhotos = async (files: File[]) => {
        if (!user) return;
        const images = files.filter((f) => f.type.startsWith('image/'));
        if (images.length < files.length) {
            toast({ variant: 'destructive', title: 'Some files were skipped', description: 'Only photos (JPG, PNG or WebP) can be added here.' });
        }
        const room = MAX_LISTING_PHOTOS - photosRef.current.length - uploading.length;
        const accepted = images.slice(0, Math.max(0, room));
        if (accepted.length < images.length) {
            toast({ title: `Listings can have up to ${MAX_LISTING_PHOTOS} photos`, description: `${images.length - accepted.length} photo(s) weren't added.` });
        }
        if (!accepted.length) return;

        const id = ensureDraftId();
        const batch = accepted.map((file, i) => ({ file, pending: { id: `${Date.now()}-${i}-${file.name}`, name: file.name } }));
        setUploading((u) => [...u, ...batch.map((b) => b.pending)]);
        let added = 0;
        const failures: string[] = [];

        const uploadOne = async ({ file, pending }: (typeof batch)[number]) => {
            try {
                const clean = await compressImage(file);
                const result = await moderateAndUpload(null, `properties/${user.uid}/${id}/photo-${pending.id}`, clean, { allowIrrelevant: true });
                if (result.success && result.downloadURL) {
                    const url = result.downloadURL;
                    setPhotos(addPhotos(photosRef.current, [{ url, label: suggestedLabel(photosRef.current) }]));
                    if (result.analysis?.context === 'IRRELEVANT') {
                        setFlagged((f) => ({ ...f, [url]: result.analysis?.reason || "This may not be a photo of the home." }));
                    }
                    added++;
                    // Save straight away so the photo is never lost.
                    void saveDraft({ silent: true });
                } else if (result.blocked) {
                    failures.push(`${file.name} isn't allowed: ${result.error}`);
                } else {
                    failures.push(`${file.name}: ${result.error ?? 'upload failed'}`);
                }
            } catch (error) {
                failures.push(`${file.name}: ${describeSaveError(error, 'upload it').description}`);
            } finally {
                setUploading((u) => u.filter((p) => p.id !== pending.id));
            }
        };

        // A few at a time, so choosing ten photos works on a slow connection.
        const queue = [...batch];
        await Promise.all(
            Array.from({ length: Math.min(UPLOAD_CONCURRENCY, queue.length) }, async () => {
                while (queue.length) await uploadOne(queue.shift()!);
            }),
        );

        if (added) {
            setShowPhotoError(false);
            toast({ title: `${added} photo${added === 1 ? '' : 's'} added`, description: 'Saved to your draft.' });
        }
        if (failures.length) {
            toast({
                variant: 'destructive',
                title: failures.length === 1 ? "A photo couldn't be added" : `${failures.length} photos couldn't be added`,
                description: failures.slice(0, 3).join(' '),
            });
        }
    };

    const updatePhotos = (next: ListingPhoto[]) => {
        setPhotos(next);
        void saveDraft({ silent: true });
    };
    const handleLabelChange = (index: number, label: PhotoLabel) =>
        updatePhotos(photosRef.current.map((p, i) => (i === index ? { ...p, label } : p)));
    const handleMakeCover = (index: number) => updatePhotos(makeCover(photosRef.current, index));
    const handleRemovePhoto = (index: number) => {
        const removed = photosRef.current[index];
        if (!removed) return;
        updatePhotos(photosRef.current.filter((_, i) => i !== index));
        void deleteMedia(removed.url);
    };

    const handleAddVideo = async (file: File) => {
        if (!user) return;
        if (!file.type.startsWith('video/')) {
            toast({ variant: 'destructive', title: "That isn't a video", description: 'Choose an MP4, WebM or MOV file.' });
            return;
        }
        if (file.size > MAX_VIDEO_SIZE) {
            toast({ variant: 'destructive', title: 'Video too large', description: 'Videos can be up to 50 MB. Try a shorter clip.' });
            return;
        }
        const id = ensureDraftId();
        setVideoUploading(true);
        try {
            const previous = videoRef.current;
            const url = await uploadMedia(file, `properties/${user.uid}/${id}/video-${Date.now()}`, { raw: true });
            setVideoUrl(url);
            await saveDraft({ silent: true });
            if (previous) void deleteMedia(previous);
            toast({ title: 'Video added', description: 'Saved to your draft.' });
        } catch (error) {
            toast({ variant: 'destructive', ...describeSaveError(error, 'upload the video') });
        } finally {
            setVideoUploading(false);
        }
    };
    const handleRemoveVideo = () => {
        const previous = videoRef.current;
        setVideoUrl(null);
        void saveDraft({ silent: true });
        if (previous) void deleteMedia(previous);
    };

    // --- Navigation ---

    const goToStep = (step: number) => {
        setCurrentStep(step);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const nextStep = async () => {
        const fields = steps[currentStep - 1].fields;
        if (fields && fields.length > 0) {
            const isValid = await form.trigger(fields as (keyof FormValues)[]);
            if (!isValid) return;
        }
        // A home without a pin can't be shown on the map or found by distance.
        if (currentStep === LOCATION_STEP) {
            const { lat, lng } = form.getValues();
            if (!Number(lat) || !Number(lng)) {
                setShowPinError(true);
                toast({
                    variant: 'destructive',
                    title: 'Set the pin on the map',
                    description: 'Zoom the map to the area and tap where the house is (or search the address).',
                });
                document.getElementById('location-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
        }
        // Photos can't be skipped: students rarely request a home they can't see.
        if (currentStep === MEDIA_STEP) {
            const added = photosRef.current.length;
            if (added < MIN_LISTING_PHOTOS) {
                setShowPhotoError(true);
                toast({
                    variant: 'destructive',
                    title: uploading.length ? 'Photos are still uploading' : `Add ${MIN_LISTING_PHOTOS - added} more photo${MIN_LISTING_PHOTOS - added === 1 ? '' : 's'}`,
                    description: `Listings need at least ${MIN_LISTING_PHOTOS} photos so students can see the home.`,
                });
                document.getElementById('photo-count')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
        }

        if (currentStep < totalSteps) {
            const next = currentStep + 1;
            goToStep(next);
            // Save as they go, so closing the page never loses photos or text.
            if (form.getValues('title')?.trim()) void saveDraft({ silent: true, step: next });
        } else {
            void form.handleSubmit(handleFinalSubmit, onInvalidPublish)();
        }
    };

    const prevStep = () => {
        if (currentStep > 1) goToStep(currentStep - 1);
    };

    // --- Logic ---

    const generateAIDescription = async () => {
        // Never overwrite what the landlord wrote without asking.
        if (form.getValues('description')?.trim() && !window.confirm('Replace your description with a new suggested one?')) return;
        setIsGeneratingDescription(true);
        try {
            const formData = form.getValues();
            const response = await fetch('/api/generate-description', {
                method: 'POST',
                headers: await authHeaders(),
                body: JSON.stringify({
                    title: formData.title,
                    type: formData.type,
                    bedrooms: formData.bedrooms,
                    bathrooms: formData.bathrooms,
                    amenities: formData.amenities,
                    address: formData.address,
                    city: formData.city,
                    state: formData.state,
                    country: formData.country,
                    school: formData.school,
                    price: formData.price,
                    currency: formData.currency,
                    rentPeriod: formData.rentPeriod,
                    monthlyInstalments: acceptsMonthlyInstalments(formData),
                    cautionFee: formData.cautionFee,
                    leaseMonths: formData.leaseMonths,
                }),
            });

            if (!response.ok) throw new Error('Generation failed');
            const { description } = await response.json();
            form.setValue('description', description, { shouldDirty: true });
            void saveDraft({ silent: true });
            toast({ title: "Draft ready", description: "Read it and change anything that isn't right before publishing." });
        } catch {
            toast({ variant: "destructive", title: "Could not draft a description", description: "Please write one yourself or try again." });
        } finally {
            setIsGeneratingDescription(false);
        }
    };

    // Warn before leaving with unsaved changes or uploads still running.
    const isDirty = form.formState.isDirty;
    const busy = uploading.length > 0 || videoUploading;
    useEffect(() => {
        if ((!isDirty && !busy) || isSubmitting) return;
        const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [isDirty, busy, isSubmitting]);

    /** Publishing with a missing detail: say which, and go to its step. */
    const onInvalidPublish = (errors: FieldErrors<FormValues>) => {
        const fields = Object.keys(errors) as (keyof FormValues)[];
        const stepIndex = steps.findIndex((s) => s.fields.some((f) => fields.includes(f as keyof FormValues)));
        const messages = fields.map((f) => errors[f]?.message).filter(Boolean);
        toast({
            variant: 'destructive',
            title: fields.length === 1 ? 'One detail needs fixing' : `${fields.length} details need fixing`,
            description: messages.join(' ') || 'Check the highlighted fields.',
        });
        if (stepIndex >= 0) goToStep(stepIndex + 1);
    };

    const handleFinalSubmit = async (values: FormValues) => {
        if (!user || publishingRef.current) return;
        if (busy) {
            toast({ title: 'Uploads still running', description: 'Wait for your photos and video to finish, then publish.' });
            return;
        }
        if (photosRef.current.length < MIN_LISTING_PHOTOS) {
            setShowPhotoError(true);
            goToStep(MEDIA_STEP);
            toast({ variant: 'destructive', title: `Add at least ${MIN_LISTING_PHOTOS} photos`, description: 'Students need to see the home before they request it.' });
            return;
        }
        publishingRef.current = true;
        setIsSubmitting(true);
        let ok = false;

        try {
            // The server publishes from the saved draft (the publish gate in
            // /api/properties/publish), so save the latest details first.
            const saved = await saveDraft({ silent: true });
            if (!saved || !draftIdRef.current) return;
            const result = await publishListing({ draftId: draftIdRef.current });
            ok = true;
            form.reset(form.getValues()); // clean, so the leave-page warning doesn't fire

            setPublished({ id: result.id, title: values.title, status: result.moderationStatus, reasons: result.reasons });
            if (result.moderationStatus === 'live') {
                toast({ title: "Your listing is live", description: `“${values.title}” is now on Lodger. Students can find and request it.` });
            } else if (result.moderationStatus === 'in_review') {
                toast({ title: 'Sent for review', description: 'A person checks it, usually within 24 hours. We’ll notify you.' });
            } else {
                toast({ variant: 'destructive', title: 'Your listing needs changes', description: result.reasons[0] ?? 'It did not pass our listing checks.' });
            }
            router.push(`/landlord/properties/${result.id}?new=true`);
        } catch (error) {
            console.error('Publish failed:', error);
            if (isEmailNotVerifiedError(error)) {
                setNeedsEmailVerification(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
                toast({ variant: 'destructive', title: 'Verify your email first', description: (error as Error).message });
            } else {
                toast({ variant: 'destructive', ...describeSaveError(error, 'publish your listing') });
            }
        } finally {
            if (!ok) {
                publishingRef.current = false;
                setIsSubmitting(false);
            }
        }
    };

    if (published) {
        const live = published.status === 'live';
        const rejected = published.status === 'rejected';
        return (
            <EmptyState
                className="mx-auto mt-10 max-w-xl"
                icon={live ? PartyPopper : rejected ? ShieldAlert : Clock}
                title={live ? 'Your listing is live' : rejected ? 'Your listing needs changes' : 'In review, usually within 24 hours'}
                description={
                    live
                        ? `“${published.title}” is published. Students can now find it and send you requests. Opening your listing…`
                        : rejected
                            ? `“${published.title}” wasn't published: ${published.reasons.join(' ') || 'it did not pass our listing checks.'} Fix it and save to resubmit.`
                            : `A person checks “${published.title}” before students see it${published.reasons.length ? `: ${published.reasons.join(' ')}` : '.'} We'll notify you when it's done.`
                }
                action={
                    <div className="flex flex-wrap justify-center gap-2">
                        <Button asChild className="rounded-xl">
                            <Link href={rejected ? `/landlord/properties/${published.id}/edit` : `/landlord/properties/${published.id}?new=true`}>
                                {rejected ? 'Fix my listing' : 'Open my listing'}
                            </Link>
                        </Button>
                        <Button asChild variant="outline" className="rounded-xl">
                            <Link href={`/landlord/properties/new?from=${published.id}`}>
                                <Copy className="mr-1.5 h-4 w-4" /> List a similar room
                            </Link>
                        </Button>
                    </div>
                }
            />
        );
    }

    const savedLabel = isSavingDraft
        ? 'Saving…'
        : busy
            ? 'Uploading…'
            : lastSavedAt
                ? `Draft saved ${formatDistanceToNow(lastSavedAt, { addSuffix: true })}${isDirty ? ' · unsaved changes' : ''}`
                : 'Not saved yet';

    return (
        <div className="space-y-6">
            <PageHeader
                back={{ href: '/landlord/properties', label: 'Properties' }}
                title={draft ? 'Finish your listing' : copyOf ? 'List a similar home' : 'Add a property'}
                description={
                    <span className="flex items-center gap-2">
                        <span className={cn('h-2 w-2 rounded-full', lastSavedAt && !isDirty && !busy ? 'bg-emerald-500' : 'bg-amber-500')} aria-hidden />
                        Step {currentStep} of {totalSteps} · {savedLabel}
                    </span>
                }
                actions={
                    <Button type="button" variant="outline" className="rounded-xl" onClick={() => void saveDraft()} disabled={isSavingDraft || isSubmitting}>
                        {isSavingDraft ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
                        Save draft
                    </Button>
                }
            />
            <Progress value={(currentStep / totalSteps) * 100} className="h-1.5" aria-label={`Step ${currentStep} of ${totalSteps}`} />

            {(needsEmailVerification || currentStep === totalSteps) && <EmailVerificationNotice action="publish this listing" />}

            {copyOf && !draftId && (
                <p className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-sm text-sky-900">
                    <Copy aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                        Copied from “{copyOf.title}”: everything except the photos. Add what makes this one different to the title (for example
                        “(Room 5)”), check the rent, then add its own photos.
                    </span>
                </p>
            )}

            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-4">
                {/* Fixed Navigation Sidebar */}
                <aside className="hidden lg:sticky lg:top-24 lg:block">
                    <StepNavigation steps={steps} currentStep={currentStep} />
                </aside>

                {/* Form Content Area */}
                <main className="lg:col-span-3">
                    <Form {...form}>
                        <form className="space-y-8 rounded-2xl border bg-card p-5 shadow-sm sm:p-8" onSubmit={(e) => e.preventDefault()}>
                            <AnimatePresence mode="wait">
                                <section key={currentStep}>
                                    {currentStep === 1 && <BasicInfoStep form={form} />}
                                    {currentStep === 2 && <LocationStep form={form} showPinError={showPinError} />}
                                    {currentStep === 3 && <AmenitiesStep form={form} />}
                                    {currentStep === 4 && <LeaseTemplateStep form={form} landlordName={userProfile?.name} />}
                                    {currentStep === 5 && (
                                        <MediaUploadStep
                                            photos={photos}
                                            uploading={uploading}
                                            flagged={flagged}
                                            onAddPhotos={(files) => void handleAddPhotos(files)}
                                            onLabelChange={handleLabelChange}
                                            onMakeCover={handleMakeCover}
                                            onRemove={handleRemovePhoto}
                                            video={videoUrl}
                                            videoUploading={videoUploading}
                                            onAddVideo={(file) => void handleAddVideo(file)}
                                            onRemoveVideo={handleRemoveVideo}
                                            showPhotoError={showPhotoError}
                                        />
                                    )}
                                    {currentStep === 6 && <AIStep form={form} isGeneratingDescription={isGeneratingDescription} generateAIDescription={generateAIDescription} />}
                                    {currentStep === 7 && <ReviewStep form={form} photos={photos} video={videoUrl} flagged={flagged} onEditStep={goToStep} />}
                                </section>
                            </AnimatePresence>

                            <footer className="flex items-center justify-between gap-3 border-t pt-6">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={prevStep}
                                    disabled={currentStep === 1 || isSubmitting}
                                    className="rounded-xl disabled:invisible"
                                >
                                    <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
                                </Button>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => void saveDraft()}
                                        disabled={isSavingDraft || isSubmitting}
                                        className="rounded-xl sm:hidden"
                                        aria-label="Save draft"
                                    >
                                        <Save className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        type="button"
                                        onClick={nextStep}
                                        disabled={isSubmitting || (currentStep === totalSteps && (isSavingDraft || busy))}
                                        className="min-w-36 rounded-xl"
                                    >
                                        {isSubmitting ? (
                                            <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Publishing…</>
                                        ) : currentStep === totalSteps ? (
                                            <><CheckCircle2 className="mr-1.5 h-4 w-4" /> Publish listing</>
                                        ) : (
                                            <>Continue <ArrowRight className="ml-1.5 h-4 w-4" /></>
                                        )}
                                    </Button>
                                </div>
                            </footer>
                        </form>
                    </Form>
                </main>
            </div>
        </div>
    );
}

type LoadState =
    | { status: 'loading' }
    | { status: 'ready'; start: WizardStart }
    | { status: 'missing'; what: 'draft' | 'listing' }
    | { status: 'error'; message: string };

/**
 * Loads `?draft=<id>` (a saved draft) or `?from=<propertyId>` (a listing to
 * copy) once, then mounts the wizard. A one-time read, not a live listener:
 * publishing deletes the draft, and a listener on a deleted draft used to
 * fail and throw the landlord onto an error page right after publishing.
 */
function DraftLoader() {
    const searchParams = useSearchParams();
    const [params] = useState(() => ({ draft: searchParams.get('draft'), from: searchParams.get('from') }));
    const firestore = useFirestore();
    const { user } = useUser();
    const [state, setState] = useState<LoadState>(() =>
        params.draft || params.from ? { status: 'loading' } : { status: 'ready', start: { draft: null } },
    );

    useEffect(() => {
        if (!user || (!params.draft && !params.from)) return;
        let cancelled = false;
        (async () => {
            try {
                if (params.draft) {
                    const snap = await getDoc(doc(firestore, 'propertyDrafts', params.draft));
                    if (cancelled) return;
                    setState(snap.exists()
                        ? { status: 'ready', start: { draft: { ...(snap.data() as PropertyDraft), id: snap.id } } }
                        : { status: 'missing', what: 'draft' });
                } else if (params.from) {
                    const snap = await getDoc(doc(firestore, 'properties', params.from));
                    if (cancelled) return;
                    const property = snap.exists() ? ({ ...(snap.data() as Property), id: snap.id }) : null;
                    setState(property && property.landlordId === user.uid
                        ? { status: 'ready', start: { draft: null, copyOf: { id: property.id, title: property.title, values: draftValuesFromProperty(property) } } }
                        : { status: 'missing', what: 'listing' });
                }
            } catch (error) {
                console.error('Loading draft failed:', error);
                if (!cancelled) setState({ status: 'error', message: describeSaveError(error, 'open this draft').description });
            }
        })();
        return () => { cancelled = true; };
    }, [user, firestore, params]);

    if (state.status === 'loading') return <PageSkeleton variant="form" />;
    if (state.status !== 'ready') {
        return (
            <EmptyState
                icon={FileQuestion}
                title={state.status === 'error' ? "Couldn't open this draft" : state.what === 'draft' ? 'This draft no longer exists' : "We couldn't find that listing to copy"}
                description={state.status === 'error' ? state.message : state.what === 'draft' ? 'It may have been published or deleted.' : 'It may have been deleted, or it belongs to another account.'}
                action={
                    <Button asChild className="rounded-xl">
                        <Link href="/landlord/properties">Back to properties</Link>
                    </Button>
                }
            />
        );
    }
    const { start } = state;
    return <PropertyWizard key={start.draft?.id ?? start.copyOf?.id ?? 'new'} draft={start.draft} copyOf={start.copyOf} />;
}

export default function AddPropertyPage() {
    return (
        <Suspense fallback={<PageSkeleton variant="form" />}>
            <DraftLoader />
        </Suspense>
    );
}
