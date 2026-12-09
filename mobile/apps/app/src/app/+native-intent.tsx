import { handleAuthRedirect } from '../lib/authRedirect';
import { isAuthRedirectUrl } from '@clive/supabase-client';

/**
 * expo-router hook for every incoming deep link (cold start and while running).
 * The Google OAuth return `clive://?code=...` would otherwise be routed to "/" and
 * the code lost; here we start the code exchange and show a "Signing you in…" screen.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    if (isAuthRedirectUrl(path)) {
      handleAuthRedirect(path).catch(() => undefined);
      return '/auth-callback';
    }
  } catch {
    // fall through to normal routing
  }
  return path;
}
