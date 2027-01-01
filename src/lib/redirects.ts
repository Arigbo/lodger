/**
 * Where to send someone after they sign in or sign up: `?redirect=` when it
 * points inside their own area (e.g. a search they started signed out),
 * otherwise their dashboard. Never another site.
 */
export function pickRedirect(redirect: string | null | undefined, home: string): string {
  if (!redirect || !redirect.startsWith('/') || redirect.startsWith('//') || redirect.includes('\\')) return home;
  return redirect === home || redirect.startsWith(`${home}/`) || redirect.startsWith(`${home}?`) ? redirect : home;
}

/** `path` with `?redirect=` carried over, when there is one. */
export function withRedirect(path: string, redirect: string | null | undefined): string {
  if (!redirect) return path;
  return `${path}${path.includes('?') ? '&' : '?'}redirect=${encodeURIComponent(redirect)}`;
}
