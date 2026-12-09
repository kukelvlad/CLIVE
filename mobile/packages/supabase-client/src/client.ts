import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Backend address and public anon key come from build-time env (mobile/apps/app/.env),
// not from code — see .env.example. EXPO_PUBLIC_* variables are inlined by Expo at build time.
// Stand: clive-stg = https://clive-stg.appcore.fyi. The anon key is public (RLS limits access);
// never put a service_role key in the app. The cloud Supabase project (zksoexscmazqngryjade)
// used by web is NOT used here.
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    'CLIVE: EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY are not set (copy .env.example to .env)'
  );
}

/** Where the app returns after Google sign-in. Must be in the GoTrue redirect allow list. */
export const AUTH_REDIRECT_URL = process.env.EXPO_PUBLIC_AUTH_REDIRECT_URL || 'clive://';

/**
 * SecureStore-backed storage adapter for supabase-js auth persistence on
 * native (sessions in the OS keychain). `expo-secure-store` has no web/Node
 * implementation — calling it during `expo export -p web`'s static
 * server-side rendering pass throws ("getValueWithKeyAsync is not a
 * function"), so web (including that Node-side export step) falls back to
 * `localStorage`, guarded for the case where it isn't defined either (SSR).
 */
const ExpoSecureStoreAdapter: SupportedStorage =
  Platform.OS === 'web'
    ? {
        getItem: (key: string) => Promise.resolve(typeof localStorage === 'undefined' ? null : localStorage.getItem(key)),
        setItem: (key: string, value: string) => {
          if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
          return Promise.resolve();
        },
        removeItem: (key: string) => {
          if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
          return Promise.resolve();
        },
      }
    : {
        getItem: (key: string) => SecureStore.getItemAsync(key),
        setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
        removeItem: (key: string) => SecureStore.deleteItemAsync(key),
      };

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // PKCE: the OAuth redirect carries ?code=..., exchanged with the stored code_verifier.
    flowType: 'pkce',
  },
});
