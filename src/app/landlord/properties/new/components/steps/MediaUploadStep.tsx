'use client';

import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Film, ImagePlus, Loader2, Star, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MIN_LISTING_PHOTOS } from '@/lib/listing-images';
import { MAX_LISTING_PHOTOS, PHOTO_LABELS, type ListingPhoto, type PhotoLabel } from '@/lib/listing-photos';
import { cn } from '@/lib/utils';

export type PendingUpload = { id: string; name: string };

interface MediaUploadStepProps {
    photos: ListingPhoto[];
    /** Photos still uploading. */
    uploading: PendingUpload[];
    /** Photos the automatic check thought might not show the home, by URL. */
    flagged: Record<string, string>;
    onAddPhotos: (files: File[]) => void;
    onLabelChange: (index: number, label: PhotoLabel) => void;
    onMakeCover: (index: number) => void;
    onRemove: (index: number) => void;
    video?: string | null;
    videoUploading: boolean;
    onAddVideo: (file: File) => void;
    onRemoveVideo: () => void;
    /** Set after the landlord tried to continue without enough photos. */
    showPhotoError?: boolean;
}

export const MediaUploadStep = ({
    photos,
    uploading,
    flagged,
    onAddPhotos,
    onLabelChange,
    onMakeCover,
    onRemove,
    video,
    videoUploading,
    onAddVideo,
    onRemoveVideo,
    showPhotoError = false,
}: MediaUploadStepProps) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const added = photos.length;
    const enough = added >= MIN_LISTING_PHOTOS;
    const full = added + uploading.length >= MAX_LISTING_PHOTOS;
    const shown = new Set(photos.map((p) => p.label));

    const take = (files: FileList | null) => {
        if (files?.length) onAddPhotos(Array.from(files));
        // Let the same file be picked again after removing it.
        if (inputRef.current) inputRef.current.value = '';
    };

    return (
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-8">
            <div className="space-y-2">
                <h2 className="font-headline text-xl font-bold tracking-tight sm:text-2xl">Photos & video</h2>
                <p className="text-sm text-muted-foreground">
                    Add at least {MIN_LISTING_PHOTOS} photos. You can choose several at once, and add more than one of each room.
                    Photos save to your draft as soon as they upload.
                </p>
            </div>

            <div
                id="photo-count"
                role="status"
                className={cn(
                    'flex items-center gap-3 rounded-xl border p-4 text-sm',
                    enough ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900' : showPhotoError ? 'border-red-200 bg-red-50/70 text-red-900' : 'bg-muted/40',
                )}
            >
                {enough ? <CheckCircle2 aria-hidden className="h-4 w-4 shrink-0" /> : <AlertCircle aria-hidden className="h-4 w-4 shrink-0" />}
                <span className="flex-1">
                    {enough
                        ? `${added} photo${added === 1 ? '' : 's'} added. You can add more any time.`
                        : `${added} of ${MIN_LISTING_PHOTOS} photos added. Add ${MIN_LISTING_PHOTOS - added} more to continue.`}
                    {uploading.length > 0 && ` Uploading ${uploading.length}…`}
                </span>
            </div>

            <div className="space-y-2">
                <p className="text-sm font-medium">Students look for</p>
                <ul className="flex flex-wrap gap-2">
                    {PHOTO_LABELS.filter((l) => l.value !== 'other').map((l) => (
                        <li
                            key={l.value}
                            className={cn(
                                'flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs',
                                shown.has(l.value) ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'text-muted-foreground',
                            )}
                        >
                            {shown.has(l.value) && <CheckCircle2 aria-hidden className="h-3 w-3" />}
                            {l.label}
                        </li>
                    ))}
                </ul>
            </div>

            <label
                htmlFor="listing-photos"
                onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    if (!full) take(e.dataTransfer.files);
                }}
                className={cn(
                    'flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center transition-colors',
                    dragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/20 hover:border-primary/50 hover:bg-primary/5',
                    full && 'pointer-events-none opacity-50',
                )}
            >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <ImagePlus aria-hidden className="h-7 w-7" />
                </span>
                <span className="text-sm font-semibold">{full ? `That's the most photos (${MAX_LISTING_PHOTOS})` : 'Choose photos'}</span>
                <span className="text-xs text-muted-foreground">
                    Pick several at once, or drag them here. JPG, PNG or WebP; we shrink them for you.
                </span>
                <input
                    ref={inputRef}
                    id="listing-photos"
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    disabled={full}
                    onChange={(e) => take(e.target.files)}
                />
            </label>

            {(photos.length > 0 || uploading.length > 0) && (
                <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">
                        The first photo is the cover students see first. Use “Make cover” to choose it, and set what each photo shows.
                    </p>
                    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {photos.map((photo, index) => (
                            <li key={photo.url} className={cn('overflow-hidden rounded-xl border bg-card', index === 0 && 'ring-2 ring-primary')}>
                                <div className="relative aspect-[4/3] bg-muted">
                                    <img src={photo.url} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" loading="lazy" />
                                    {index === 0 && (
                                        <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground shadow">
                                            <Star aria-hidden className="h-3 w-3 fill-current" /> Cover photo
                                        </span>
                                    )}
                                </div>
                                <div className="space-y-2 p-3">
                                    <label className="block text-xs font-medium text-muted-foreground">
                                        This photo shows
                                        <select
                                            value={photo.label}
                                            onChange={(e) => onLabelChange(index, e.target.value as PhotoLabel)}
                                            className="mt-1 block h-9 w-full rounded-lg border border-input bg-background px-2 text-sm text-foreground"
                                        >
                                            {PHOTO_LABELS.map((l) => (
                                                <option key={l.value} value={l.value}>
                                                    {l.label}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    {flagged[photo.url] && (
                                        <p className="flex items-start gap-1.5 rounded-lg bg-orange-50 px-2 py-1.5 text-xs text-orange-800">
                                            <AlertCircle aria-hidden className="mt-0.5 h-3 w-3 shrink-0" />
                                            {flagged[photo.url]}
                                        </p>
                                    )}
                                    <div className="flex items-center justify-between gap-2">
                                        {index === 0 ? (
                                            <span className="text-xs text-muted-foreground">Shown first</span>
                                        ) : (
                                            <Button type="button" variant="outline" size="sm" className="h-8 rounded-lg" onClick={() => onMakeCover(index)}>
                                                <Star aria-hidden className="mr-1 h-3.5 w-3.5" /> Make cover
                                            </Button>
                                        )}
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="h-8 rounded-lg text-muted-foreground hover:text-destructive"
                                            onClick={() => onRemove(index)}
                                            aria-label={`Remove photo ${index + 1}`}
                                        >
                                            <Trash2 aria-hidden className="mr-1 h-3.5 w-3.5" /> Remove
                                        </Button>
                                    </div>
                                </div>
                            </li>
                        ))}
                        {uploading.map((u) => (
                            <li key={u.id} className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/40 p-3 text-center">
                                <Loader2 aria-hidden className="h-6 w-6 animate-spin text-primary" />
                                <span className="text-xs font-medium">Uploading…</span>
                                <span className="max-w-full truncate text-xs text-muted-foreground">{u.name}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="space-y-3 rounded-2xl border p-4">
                <div>
                    <p className="flex items-center gap-2 text-sm font-semibold">
                        <Film aria-hidden className="h-4 w-4 text-primary" /> Video walkthrough (optional)
                    </p>
                    <p className="text-xs text-muted-foreground">A short phone video of the room and compound. MP4, WebM or MOV, up to 50 MB.</p>
                </div>
                {videoUploading ? (
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> Uploading video… this can take a minute on mobile data.
                    </p>
                ) : video ? (
                    <div className="space-y-2">
                        <video src={video} controls className="aspect-video w-full max-w-md rounded-xl bg-black" />
                        <Button type="button" variant="ghost" size="sm" className="rounded-lg text-muted-foreground hover:text-destructive" onClick={onRemoveVideo}>
                            <X aria-hidden className="mr-1 h-3.5 w-3.5" /> Remove video
                        </Button>
                    </div>
                ) : (
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent">
                        <Film aria-hidden className="h-4 w-4" /> Choose a video
                        <input
                            type="file"
                            accept="video/*"
                            className="sr-only"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) onAddVideo(file);
                                e.target.value = '';
                            }}
                        />
                    </label>
                )}
            </div>
        </motion.div>
    );
};
