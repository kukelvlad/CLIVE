import { colors, fonts, useTextScale } from '@clive/design-system';
import { pendingOAuthExchange } from '@clive/supabase-client';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

/**
 * Shown while the Google sign-in code is exchanged for a session (started by
 * `+native-intent.tsx`). On success "/" decides between onboarding and the menu;
 * on failure the register screen shows the error from `lib/authRedirect`.
 */
export default function AuthCallbackScreen() {
  const router = useRouter();
  const scale = useTextScale();

  useEffect(() => {
    let active = true;
    (async () => {
      let ok = false;
      try {
        const p = pendingOAuthExchange();
        ok = p ? await p : false;
      } catch {
        ok = false;
      }
      if (!active) return;
      router.replace(ok ? '/' : '/register');
    })();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <View style={styles.root} accessibilityLiveRegion="polite">
      <ActivityIndicator color={colors.navy} size="large" />
      <Text style={[styles.text, { fontSize: 19 * scale }]}>Signing you in…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, gap: 16 },
  text: { color: colors.navy, fontFamily: fonts.body, fontWeight: '600' },
});
