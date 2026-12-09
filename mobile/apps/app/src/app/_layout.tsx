import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_400Regular_Italic,
  AtkinsonHyperlegible_700Bold,
} from '@expo-google-fonts/atkinson-hyperlegible';
import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import { Stack, router, usePathname } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors, hydrateAccessibilityPrefs } from '@clive/design-system';
import { trackEvent } from '@clive/supabase-client';

import { PlayerProvider } from '../lib/PlayerContext';
import { initReminders } from '../lib/reminders';
import { initSessionTracking, noteReminderOpened } from '../lib/sessionTracker';

SplashScreen.preventAutoHideAsync();
initReminders();
// app_install / app_session_start / app_session_end, new session after >= 30 min in the background.
initSessionTracking();

/** Tapping a reminder opens the app on the home screen (cold start or from background). */
function useReminderTapToHome() {
  useEffect(() => {
    let handledId: string | null = null;
    const go = (resp: Notifications.NotificationResponse | null) => {
      if (!resp) return;
      const id = resp.notification.request.identifier;
      if (id === handledId) return;
      handledId = id;
      const kind = (resp.notification.request.content.data as { kind?: unknown } | undefined)?.kind;
      noteReminderOpened(id, typeof kind === 'string' ? kind : undefined);
      // Defer so the navigator is mounted on a cold start.
      setTimeout(() => {
        try {
          router.replace('/');
        } catch {
          /* navigator not ready — the app opens on home anyway */
        }
      }, 300);
      Notifications.clearLastNotificationResponseAsync?.().catch(() => undefined);
    };
    Notifications.getLastNotificationResponseAsync()
      .then(go)
      .catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener(go);
    return () => sub.remove();
  }, []);
}

const SCREEN_NAMES: Record<string, string> = {
  '/': 'home',
  '/register': 'register',
  '/auth-callback': 'auth_callback',
  '/onboarding': 'onboarding',
  '/cognitive-age-test': 'cog_test',
  '/insights': 'insights',
  '/profile': 'profile',
  '/settings': 'settings',
  '/help': 'help',
};

function screenName(pathname: string): string {
  if (SCREEN_NAMES[pathname]) return SCREEN_NAMES[pathname];
  const g = /^\/games\/([a-z]+)$/.exec(pathname);
  return g ? 'game_' + g[1] : 'other';
}

/**
 * screen_view for every screen the user really stays on (a route that is replaced within
 * 400 ms, like "/" redirecting to the sign-in screen, is not counted).
 */
function useScreenViews() {
  const pathname = usePathname();
  const prev = useRef<string | null>(null);
  useEffect(() => {
    const screen = screenName(pathname);
    const t = setTimeout(() => {
      if (prev.current === screen) return;
      trackEvent('screen_view', prev.current ? { screen, prev_screen: prev.current } : { screen });
      prev.current = screen;
    }, 400);
    return () => clearTimeout(t);
  }, [pathname]);
}

/**
 * Root layout — plain Stack, headers off everywhere. `Screen` (design
 * system) renders its own header/back-button per screen, matching the web
 * app's single custom `Screen` wrapper rather than native nav chrome.
 *
 * Fonts are bundled (no runtime Google Fonts fetch, unlike web) and the
 * splash screen stays up until they're loaded — before this, screen titles
 * would silently fall back to the system serif/sans-serif.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_700Bold,
    AtkinsonHyperlegible_400Regular_Italic,
  });

  useReminderTapToHome();
  useScreenViews();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    hydrateAccessibilityPrefs().catch(() => undefined);
    // app_session_start / app_session_end are written by lib/sessionTracker.ts (initSessionTracking above).
  }, []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <PlayerProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="register" />
          <Stack.Screen name="auth-callback" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="cognitive-age-test" />
          <Stack.Screen name="insights" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="help" />
          {/* Game route filenames match the `exercise_id` values already
              stored in Supabase (web app's GAMES array) so session history
              stays consistent across web and native. */}
          <Stack.Screen name="games/shopping" />
          <Stack.Screen name="games/odd" />
          <Stack.Screen name="games/yesterday" />
          <Stack.Screen name="games/chain" />
          <Stack.Screen name="games/pairs" />
          <Stack.Screen name="games/route" />
        </Stack>
      </PlayerProvider>
    </SafeAreaProvider>
  );
}
