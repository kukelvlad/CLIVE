import { completeOAuthRedirect, isAuthRedirectUrl, parseRedirectParams, supabase, trackEvent } from '@clive/supabase-client';

/**
 * App-wide handling of the Google OAuth return (`clive://?code=...`).
 *
 * Why global: on Android the browser hands the redirect back to MainActivity as a deep
 * link. expo-router then navigates on its own, which could unmount the register screen
 * that was awaiting `openAuthSessionAsync`, so the code was never exchanged and the user
 * silently stayed on the welcome screen. Now the deep link itself (see `+native-intent.tsx`)
 * starts the exchange and routes to `/auth-callback`, and the register screen only shows
 * the outcome. The exchange is de-duplicated per code in `@clive/supabase-client`.
 */

type Listener = () => void;
let lastError: string | null = null;
const listeners = new Set<Listener>();

export function getAuthRedirectError(): string | null {
  return lastError;
}
export function clearAuthRedirectError() {
  lastError = null;
  listeners.forEach((l) => l());
}
export function subscribeAuthRedirectError(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
function setError(msg: string) {
  lastError = msg;
  listeners.forEach((l) => l());
}

/**
 * Whether the signed-in account was created by this very sign-in (true) or is a returning user (false).
 * undefined when unknown. Uses the stored session only (no network).
 */
export async function accountIsNew(): Promise<boolean | undefined> {
  try {
    const { data } = await supabase.auth.getSession();
    const u = data.session?.user;
    if (!u?.created_at || !u.last_sign_in_at) return undefined;
    return Math.abs(Date.parse(u.last_sign_in_at) - Date.parse(u.created_at)) < 120_000;
  } catch {
    return undefined;
  }
}

/**
 * The same redirect reaches us twice (deep link + browser result) and both callers run this function.
 * The exchange itself is de-duplicated per code; the analytics events must be too: one per redirect.
 */
const reportedRedirects = new Set<string>();
function firstReport(url: string): boolean {
  const p = parseRedirectParams(url);
  const key = p.code || p.access_token || p.error || url;
  if (reportedRedirects.has(key)) return false;
  reportedRedirects.add(key);
  return true;
}

/** Starts (or joins) the exchange for an incoming URL. Resolves true when signed in. */
export async function handleAuthRedirect(url: string): Promise<boolean> {
  if (!isAuthRedirectUrl(url)) return false;
  const report = firstReport(url);
  try {
    const ok = await completeOAuthRedirect(url);
    if (ok) {
      lastError = null;
      if (report) {
        const isNew = await accountIsNew();
        trackEvent('reg_completed', isNew === undefined ? { method: 'google' } : { method: 'google', is_new: isNew });
      }
      return true;
    }
    if (report) trackEvent('reg_failed', { method: 'google', code: 'oauth_no_session' });
    setError('Google sign-in did not finish. Please try again, or continue with email.');
    return false;
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    console.warn('[CLIVE auth] Google redirect exchange failed:', raw);
    if (report) trackEvent('reg_failed', { method: 'google', code: 'oauth_exchange_failed' });
    setError(`Google sign-in failed. ${humanizeGoogleError(raw)}`);
    return false;
  }
}

function humanizeGoogleError(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('network') || lower.includes('fetch')) return 'Please check your internet connection and try again.';
  if (lower.includes('access_denied') || lower.includes('denied')) return 'Access was not granted. Please try again, or continue with email.';
  if (lower.includes('code verifier') || lower.includes('code_verifier') || lower.includes('flow state'))
    return 'The sign-in session expired. Please tap “Continue with Google” again.';
  // Keep the server text visible (short) so problems like a redirect allow-list mismatch can be reported.
  const short = raw.length > 140 ? `${raw.slice(0, 140)}…` : raw;
  return `Please try again, or continue with email. (${short})`;
}
