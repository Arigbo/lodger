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

  // Phones: a slim bar along the very bottom, so it doesn't sit over the homepage search.
  return (
    <div
      role="region"
      aria-label="Cookie notice"
      className="fixed inset-x-0 bottom-0 z-[60] border-t bg-background/95 px-4 py-3 shadow-2xl backdrop-blur sm:inset-x-6 sm:bottom-6 sm:mx-auto sm:max-w-2xl sm:rounded-2xl sm:border sm:p-5"
    >
      <div className="flex items-center gap-3 sm:gap-4">
        <Cookie aria-hidden className="hidden h-5 w-5 shrink-0 text-primary sm:block" />
        <p className="flex-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          <span className="sm:hidden">Lodger uses only essential cookies, no advertising or analytics. </span>
          <span className="hidden sm:inline">
            Lodger uses only essential cookies and storage: to keep you signed in, keep payments secure and remember
            this notice. We don&apos;t use advertising or analytics cookies.{' '}
          </span>
          <Link href="/cookies" className="font-medium text-foreground underline underline-offset-4">
            Cookie policy
          </Link>
        </p>
        <Button onClick={dismiss} size="sm" className="shrink-0 rounded-xl sm:h-10 sm:px-4">
          Got it
        </Button>
      </div>
    </div>
  );
}
