import { supabase } from './client';
import type { ProfileRow } from './types';

/**
 * Registration is mandatory on clive-stg — anonymous sign-in is disabled server-side, so this
 * client never calls `signInAnonymously()`. Use `getGoogleSignInUrl`/`completeOAuthRedirect`
 * (oauth.ts) or `sendEmailOtp`/`verifyEmailOtp` (below) instead.
 */

/** Step 1 of email sign-in: request a 6-digit code. `shouldCreateUser` lets new users register this way. */
export async function sendEmailOtp(email: string) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
  if (error) throw error;
}

/** Step 2 of email sign-in: verify the 6-digit code sent to `email`. */
export async function verifyEmailOtp(email: string, token: string) {
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
  return data.user;
}

export async function getProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as ProfileRow | null;
}

export async function upsertProfile(profile: ProfileRow) {
  const { error } = await supabase.from('profiles').upsert(profile);
  if (error) throw error;
}

export async function signOut() {
  await supabase.auth.signOut();
}

/**
 * Real in-app account deletion — calls the `delete-account` Edge Function
 * (JWT-scoped caller identification + service-role admin delete).
 */
export async function deleteAccount() {
  const { data, error } = await supabase.functions.invoke('delete-account');
  if (error || !data?.success) {
    throw error || new Error('Account deletion failed');
  }
  await supabase.auth.signOut();
}
