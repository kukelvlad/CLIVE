import { getProfile } from '@clive/supabase-client';

/** Where to send the user right after a successful sign-in: onboarding (no profile yet) or the menu. */
export async function nextRouteAfterAuth(userId: string): Promise<'/' | '/onboarding'> {
  const profile = await getProfile(userId);
  return profile ? '/' : '/onboarding';
}

/**
 * Turns Supabase/network errors into short, plain-language messages sized for
 * 55+ readers (task 3.2.3: "understandable large error messages: invalid or
 * expired code, no network, too many attempts"). Falls back to the raw
 * message rather than hiding unexpected errors entirely.
 */
export function humanizeAuthError(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  const lower = message.toLowerCase();

  if (lower.includes('network') || lower.includes('fetch')) {
    return 'No internet connection. Please check your connection and try again.';
  }
  if (lower.includes('rate limit') || lower.includes('security purposes') || lower.includes('too many')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (lower.includes('expired') || lower.includes('invalid') || lower.includes('token')) {
    return "That code is incorrect or has expired. Please check it or request a new one.";
  }
  return message || 'Something went wrong. Please try again.';
}
