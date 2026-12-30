'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Cookie } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Bump when the cookie policy changes in a way people should see again. */
const NOTICE_KEY = 'lodger-cookie-notice';
const NOTICE_VERSION = '2026-12';

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

function hasSeenNotice() {
  try {
    return window.localStorage.getItem(NOTICE_KEY) === NOTICE_VERSION;
  } catch {
    return false;
  }
}

/**
 * True when another page shows Lodger in a frame, as the portfolio's preview does.
 * Nobody can press "Got it" there, so the notice would only cover the page.
 */
function isFramed() {
  return window.self !== window.top;
}

/**
 * Tells visitors which cookies and storage Lodger uses. Lodger sets only
 * strictly necessary ones (sign-in, payment security, this choice), so there
 * is nothing to opt in to. If analytics or advertising cookies are ever
 * added, this must become a consent prompt that blocks them until accepted,
 * and they must stay off in a frame, where no one can accept.
 */
export function CookieNotice() {
  // Hidden on the server and until the browser says whether the notice is needed.
  const hidden = useSyncExternalStore(subscribe, () => isFramed() || hasSeenNotice(), () => true);
  const [dismissed, setDismissed] = useState(false);

  if (hidden || dismissed) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(NOTICE_KEY, NOTICE_VERSION);
    } catch {
      // Storage blocked: the notice simply shows again next visit.
    }
    setDismissed(true);
  };

  return (
    <div
      role="region"
      aria-label="Cookie notice"
      className="fixed inset-x-3 bottom-24 z-[60] mx-auto max-w-2xl rounded-2xl border bg-background/95 p-4 shadow-2xl backdrop-blur sm:inset-x-6 sm:bottom-6 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex gap-3">
          <Cookie aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p className="text-sm leading-relaxed text-muted-foreground">
            Lodger uses only essential cookies and storage: to keep you signed in, keep payments secure and remember
            this notice. We don&apos;t use advertising or analytics cookies.{' '}
            <Link href="/cookies" className="font-medium text-foreground underline underline-offset-4">
              Cookie policy
            </Link>
          </p>
        </div>
        <Button onClick={dismiss} className="shrink-0 rounded-xl">
          Got it
        </Button>
      </div>
    </div>
  );
}
