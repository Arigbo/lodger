import { describeUploadError, getErrorCode, getErrorMessage } from '@/lib/errors';

type Described = { title: string; description: string };

/** HTTP status of an `ApiRequestError` (or any error carrying a numeric status). */
function httpStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error && typeof error.status === 'number') return error.status;
  const match = /\((\d{3})\)/.exec(getErrorMessage(error, ''));
  return match ? Number(match[1]) : undefined;
}

/**
 * Tells a landlord why saving or publishing a listing failed, with the real
 * reason instead of always blaming their connection. `action` is what they
 * were doing, e.g. "save your draft" or "publish".
 */
export function describeSaveError(error: unknown, action: string): Described {
  const code = getErrorCode(error) ?? '';
  if (code.startsWith('storage/') || code.startsWith('media/')) return describeUploadError(error);

  const status = httpStatus(error);
  const title = `Couldn't ${action}`;

  if (code === 'permission-denied' || code === 'firestore/permission-denied') {
    return {
      title,
      description:
        "Lodger refused the change (permission denied). You may have been signed out, or this draft belongs to another account. Sign in again with the account that started it, then try again.",
    };
  }
  if (code === 'unauthenticated' || status === 401) {
    return { title, description: "You've been signed out. Sign in again, then try again. Your work on this page is kept until you leave it." };
  }
  if (status === 403) {
    return {
      title,
      description:
        "Lodger's server refused the request (error 403). This is usually the site's security check. Wait a moment and try again; if it keeps happening, reload the page.",
    };
  }
  if (status === 429 || code === 'resource-exhausted') {
    return { title, description: 'Too many tries in a short time. Wait a minute, then try again.' };
  }
  if (status !== undefined && status >= 500) {
    return { title, description: `Lodger's server had a problem (error ${status}). Try again in a minute.` };
  }
  const message = getErrorMessage(error, '');
  if (code === 'unavailable' || code === 'deadline-exceeded' || /failed to fetch|network|offline/i.test(message)) {
    return { title, description: "Lodger couldn't be reached. Check your internet connection, then try again." };
  }
  return { title, description: message ? `${message.replace(/\.?$/, '.')} Please try again.` : 'Something went wrong. Please try again.' };
}
