import { supabase, AUTH_REDIRECT_URL } from './client';

/**
 * Google sign-in for the mobile app (registration is mandatory at start: Google is the main
 * method, e-mail code via Brevo is the fallback).
 *
 * Returns the URL to open in the system browser (expo-web-browser `openAuthSessionAsync`).
 * After Google and GoTrue finish, the browser returns to `clive://...` (scheme "clive" in
 * app.json, in the GoTrue redirect allow list on clive-stg). Pass that URL to
 * `completeOAuthRedirect`.
 */
export async function getGoogleSignInUrl(redirectTo: string = AUTH_REDIRECT_URL): Promise<string> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: { scope: 'email profile', prompt: 'select_account' },
    },
  });
  if (error) throw error;
  if (!data?.url) throw new Error('Google sign-in: no URL returned');
  return data.url;
}

/**
 * Parses `?a=b&c=d` and `#a=b` parts of a URL by hand. React Native's built-in `URL`
 * does not implement `searchParams` reliably, and custom-scheme URLs like
 * `clive://?code=...` (empty host) are not parsed consistently either.
 */
export function parseRedirectParams(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const add = (part: string) => {
    for (const pair of part.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      const k = eq >= 0 ? pair.slice(0, eq) : pair;
      const v = eq >= 0 ? pair.slice(eq + 1) : '';
      try {
        out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
      } catch {
        out[k] = v;
      }
    }
  };
  const hashIdx = url.indexOf('#');
  const beforeHash = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  const qIdx = beforeHash.indexOf('?');
  if (qIdx >= 0) add(beforeHash.slice(qIdx + 1));
  if (hashIdx >= 0) add(url.slice(hashIdx + 1));
  return out;
}

/** True if this incoming URL is the OAuth return (carries a code, tokens, or an OAuth error). */
export function isAuthRedirectUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const p = parseRedirectParams(url);
  return !!(p.code || p.access_token || p.error || p.error_description);
}

/** One exchange per code: the redirect can reach the app twice (browser result + deep link). */
const inflight = new Map<string, Promise<boolean>>();
let lastStarted: Promise<boolean> | null = null;

/** The most recent exchange started (or null) — lets screens wait for a sign-in already in progress. */
export function pendingOAuthExchange(): Promise<boolean> | null {
  return lastStarted;
}

/**
 * Finish sign-in from the redirect URL (clive://?code=... for PKCE, or #access_token=... implicit).
 * Returns true if a session was established; throws with a readable message on failure.
 */
export function completeOAuthRedirect(url: string): Promise<boolean> {
  const p = parseRedirectParams(url);
  const key = p.code || p.access_token || p.error || url;
  const existing = inflight.get(key);
  if (existing) return existing;
  const run = (async () => {
    const errorDesc = p.error_description || p.error;
    if (errorDesc) throw new Error(`Google sign-in failed: ${errorDesc}`);

    if (p.code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(p.code);
      if (error) throw error;
      return !!data.session;
    }
    if (p.access_token && p.refresh_token) {
      const { data, error } = await supabase.auth.setSession({ access_token: p.access_token, refresh_token: p.refresh_token });
      if (error) throw error;
      return !!data.session;
    }
    return false;
  })();
  inflight.set(key, run);
  lastStarted = run;
  return run;
}
