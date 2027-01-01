"use client";

import { useState, type ReactNode } from "react";
import Image, { type ImageProps } from "next/image";

type SafeImageProps = ImageProps & {
  /** Shown instead of the browser's broken-image icon when the photo can't load. Nothing by default. */
  fallback?: ReactNode;
};

/**
 * `next/image` that never shows a broken-image icon: if the file or the image
 * optimiser fails (a blocked request, a deleted upload, a slow phone network),
 * it shows `fallback` instead, so the box behind it stays clean.
 */
export function SafeImage({ fallback = null, onError, ...props }: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<ImageProps["src"] | null>(null);
  if (failedSrc !== null && failedSrc === props.src) return <>{fallback}</>;
  return (
    // eslint-disable-next-line jsx-a11y/alt-text -- alt is passed through in props
    <Image
      {...props}
      onError={(event) => {
        setFailedSrc(props.src);
        onError?.(event);
      }}
    />
  );
}
