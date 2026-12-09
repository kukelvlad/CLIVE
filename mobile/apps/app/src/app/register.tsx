import {
  Icon,
  Illustration,
  Numpad,
  PrimaryBtn,
  SecondaryBtn,
  bodyFontSize,
  colors,
  fonts,
  minFontSize,
  radius,
  spacing,
  useTextScale,
} from '@clive/design-system';
import {
  AUTH_REDIRECT_URL,
  getGoogleSignInUrl,
  pendingOAuthExchange,
  sendEmailOtp,
  supabase,
  trackEvent,
  verifyEmailOtp,
} from '@clive/supabase-client';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, useMemo } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PRIVACY_POLICY_URL } from '../lib/config';
import { humanizeAuthError, nextRouteAfterAuth } from '../lib/authErrors';
import { accountIsNew, clearAuthRedirectError, getAuthRedirectError, handleAuthRedirect, subscribeAuthRedirectError } from '../lib/authRedirect';
import { ILLUSTRATIONS } from '../lib/illustrations';

type Step = 'start' | 'email' | 'code' | 'password';

const RESEND_SECONDS = 60;
const CODE_LENGTH = 6;

/**
 * Mandatory registration screen (Этап A task 3.2) — the only entry point when
 * there's no session. Ported from web's Onboarding step-0 welcome content
 * (hero illustration, headline, feature pills) which now doubles as the
 * registration pitch, since web's silent anonymous sign-in is gone on
 * clive-stg (anonymous auth is disabled server-side).
 */
export default function RegisterScreen() {
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);
  const router = useRouter();
  const [step, setStep] = useState<Step>('start');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => getAuthRedirectError());
  const [googleBusy, setGoogleBusy] = useState(false);
  const [sendBusy, setSendBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const resendTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    trackEvent('reg_start', { method_offered: 'google,email' });
    // Errors from the Google redirect handled app-wide (lib/authRedirect) show up here.
    const unsub = subscribeAuthRedirectError(() => {
      const e = getAuthRedirectError();
      if (e && mounted.current) setError(e);
    });
    return () => {
      mounted.current = false;
      unsub();
      if (resendTimer.current) clearInterval(resendTimer.current);
    };
  }, []);

  function startResendCountdown() {
    setResendIn(RESEND_SECONDS);
    if (resendTimer.current) clearInterval(resendTimer.current);
    resendTimer.current = setInterval(() => {
      setResendIn((s) => {
        if (s <= 1) {
          if (resendTimer.current) clearInterval(resendTimer.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }

  async function afterSignedIn() {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setError('Something went wrong signing you in. Please try again.');
      return;
    }
    const route = await nextRouteAfterAuth(data.user.id);
    router.replace(route);
  }

  async function handleGoogle() {
    setError(null);
    clearAuthRedirectError();
    setGoogleBusy(true);
    trackEvent('reg_method_tap', { method: 'google' });
    try {
      const url = await getGoogleSignInUrl();
      const before = pendingOAuthExchange();
      const result = await WebBrowser.openAuthSessionAsync(url, AUTH_REDIRECT_URL);
      console.log('[CLIVE auth] openAuthSessionAsync result:', result.type);

      // On Android the redirect also arrives as a deep link: +native-intent starts the
      // exchange and /auth-callback navigates. Leave it to that path if it already started.
      const deepLinkStarted = () => pendingOAuthExchange() !== before;
      if (deepLinkStarted()) return;

      if (result.type === 'success' && 'url' in result && result.url) {
        const ok = await handleAuthRedirect(result.url);
        if (ok && mounted.current) await afterSignedIn();
        else if (!ok && mounted.current) setError(getAuthRedirectError() || 'Google sign-in did not finish. Please try again, or continue with email.');
        return;
      }

      // Browser closed without a redirect (or the deep link is a moment late): wait briefly.
      await new Promise((r) => setTimeout(r, 1200));
      if (deepLinkStarted() || !mounted.current) return;
      trackEvent('reg_failed', { method: 'google', code: `browser_${result.type}` });
      setError('Google sign-in was closed before it finished. Please try again, or continue with email.');
    } catch (e) {
      trackEvent('reg_failed', { method: 'google', code: 'exception' });
      console.warn('[CLIVE auth] Google sign-in error:', e instanceof Error ? e.message : String(e));
      if (mounted.current) setError(humanizeAuthError(e));
    } finally {
      if (mounted.current) setGoogleBusy(false);
    }
  }

  async function handleSendCode() {
    setError(null);
    setSendBusy(true);
    try {
      await sendEmailOtp(email.trim());
      trackEvent('reg_code_sent', { method: 'email', resend: step === 'code' });
      setStep('code');
      setCode('');
      startResendCountdown();
    } catch (e) {
      trackEvent('reg_failed', { method: 'email', code: 'send_otp_failed' });
      setError(humanizeAuthError(e));
    } finally {
      setSendBusy(false);
    }
  }

  async function handleVerify(fullCode: string) {
    setError(null);
    setVerifyBusy(true);
    try {
      await verifyEmailOtp(email.trim(), fullCode);
      const isNew = await accountIsNew();
      trackEvent('reg_completed', isNew === undefined ? { method: 'email' } : { method: 'email', is_new: isNew });
      await afterSignedIn();
    } catch (e) {
      trackEvent('reg_failed', { method: 'email', code: 'verify_otp_failed' });
      setError(humanizeAuthError(e));
      setCode('');
    } finally {
      setVerifyBusy(false);
    }
  }

  /** Plain email + password sign-in (kept low-key: used for store-review / support accounts). No sign-up, no reset here. */
  async function handlePasswordSignIn() {
    setError(null);
    setPasswordBusy(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw signInError;
      trackEvent('reg_completed', { method: 'password', is_new: false });
      setPassword('');
      await afterSignedIn();
    } catch (e) {
      const msg = e instanceof Error ? e.message.toLowerCase() : '';
      trackEvent('reg_failed', { method: 'password', code: msg.includes('invalid') ? 'invalid_credentials' : 'sign_in_failed' });
      setError(
        msg.includes('invalid login') || msg.includes('invalid credentials')
          ? 'The email or password is not correct. Please check them and try again.'
          : humanizeAuthError(e)
      );
    } finally {
      if (mounted.current) setPasswordBusy(false);
    }
  }

  function tapDigit(n: number) {
    if (verifyBusy || code.length >= CODE_LENGTH) return;
    const next = code + String(n);
    setCode(next);
    if (next.length === CODE_LENGTH) handleVerify(next);
  }

  const emailLooksValid = /\S+@\S+\.\S+/.test(email.trim());

  if (step === 'code') {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <SecondaryBtn
            icon={<Ionicons name="arrow-back" size={20} color={colors.navy} />}
            onPress={() => {
              setStep('email');
              setCode('');
              setError(null);
            }}
            style={styles.backBtn}
          >
            Back
          </SecondaryBtn>

          <Text style={styles.heading}>Enter your code</Text>
          <Text style={styles.body}>We sent a 6-digit code to {email.trim()}.</Text>

          <View style={styles.codeBoxesRow}>
            {Array.from({ length: CODE_LENGTH }).map((_, i) => (
              <View key={i} style={[styles.codeBox, code[i] !== undefined && styles.codeBoxFilled]}>
                <Text style={styles.codeBoxText}>{code[i] ?? ''}</Text>
              </View>
            ))}
          </View>

          {verifyBusy && <ActivityIndicator color={colors.navy} style={{ marginBottom: 16 }} />}

          {error ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Icon name="alert" size={18} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Numpad
            tint={colors.tealL}
            disabled={verifyBusy}
            onDigit={tapDigit}
            onDelete={() => setCode((c) => c.slice(0, -1))}
          />

          <Pressable
            disabled={resendIn > 0}
            onPress={handleSendCode}
            style={styles.resendLink}
            accessibilityRole="button"
          >
            <Text style={[styles.resendText, resendIn > 0 && styles.resendTextDisabled]}>
              {resendIn > 0 ? `Send again in ${resendIn}s` : 'Send again'}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (step === 'password') {
    const canSubmit = emailLooksValid && password.length > 0 && !passwordBusy;
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <SecondaryBtn
            icon={<Ionicons name="arrow-back" size={20} color={colors.navy} />}
            onPress={() => {
              setStep('start');
              setPassword('');
              setError(null);
            }}
            style={styles.backBtn}
          >
            Back
          </SecondaryBtn>

          <Text style={styles.heading}>Sign in with password</Text>
          <Text style={styles.body}>Enter the email and password of your existing account.</Text>

          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={colors.textM}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            accessibilityLabel="Email address"
            style={styles.input}
          />

          <View style={styles.passwordRow}>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.textM}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="current-password"
              autoCorrect={false}
              accessibilityLabel="Password"
              onSubmitEditing={() => {
                if (canSubmit) handlePasswordSignIn();
              }}
              style={[styles.input, styles.passwordInput]}
            />
            <Pressable
              onPress={() => setShowPassword((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              style={styles.showBtn}
            >
              <Text style={styles.showBtnText}>{showPassword ? 'Hide' : 'Show'}</Text>
            </Pressable>
          </View>

          {error ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Icon name="alert" size={18} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <PrimaryBtn
            icon={passwordBusy ? <ActivityIndicator color="#fff" /> : <Ionicons name="arrow-forward" size={20} color="#fff" />}
            disabled={!canSubmit}
            onPress={handlePasswordSignIn}
          >
            {passwordBusy ? 'Signing in…' : 'Sign in'}
          </PrimaryBtn>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (step === 'email') {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <SecondaryBtn
            icon={<Ionicons name="arrow-back" size={20} color={colors.navy} />}
            onPress={() => {
              setStep('start');
              setError(null);
            }}
            style={styles.backBtn}
          >
            Back
          </SecondaryBtn>

          <Text style={styles.heading}>Continue with email</Text>
          <Text style={styles.body}>We'll send a 6-digit code to sign you in — no password needed.</Text>

          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={colors.textM}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            accessibilityLabel="Email address"
            style={styles.input}
          />

          {error ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Icon name="alert" size={18} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <PrimaryBtn
            icon={sendBusy ? <ActivityIndicator color="#fff" /> : <Ionicons name="arrow-forward" size={20} color="#fff" />}
            disabled={!emailLooksValid || sendBusy}
            onPress={handleSendCode}
          >
            {sendBusy ? 'Sending…' : 'Send code'}
          </PrimaryBtn>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.wordmark}>CLIVE</Text>

        <View style={styles.heroWrap}>
          <Illustration source={ILLUSTRATIONS.hero_still_life} style={styles.hero} />
        </View>

        <Text style={styles.title}>
          Your mind deserves{'\n'}
          <Text style={{ color: colors.teal }}>daily care.</Text>
        </Text>
        <Text style={styles.body}>
          CLIVE is a calm, ad-free app of short daily exercises for memory, attention and focus, built for
          adults 55+.
        </Text>

        <View style={styles.pillsRow}>
          {['Working Memory', 'Attention', 'Executive Function', 'Episodic Memory'].map((t, i) => (
            <View
              key={t}
              style={[
                styles.pill,
                { backgroundColor: i % 2 === 0 ? colors.tealL : colors.mintL, borderColor: i % 2 === 0 ? colors.teal : colors.mint },
              ]}
            >
              <Text style={[styles.pillText, { color: i % 2 === 0 ? colors.tealText : colors.goldText }]}>{t}</Text>
            </View>
          ))}
        </View>

        {error ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Icon name="alert" size={18} color={colors.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <PrimaryBtn
          icon={googleBusy ? <ActivityIndicator color="#fff" /> : undefined}
          disabled={googleBusy}
          onPress={handleGoogle}
        >
          {googleBusy ? 'Opening Google…' : 'Continue with Google'}
        </PrimaryBtn>

        <View style={{ height: spacing.md }} />

        <SecondaryBtn
          disabled={googleBusy}
          onPress={() => {
            trackEvent('reg_method_tap', { method: 'email' });
            setStep('email');
          }}
        >
          Continue with email
        </SecondaryBtn>

        <Pressable
          accessibilityRole="link"
          disabled={googleBusy}
          onPress={() => {
            trackEvent('reg_method_tap', { method: 'password' });
            setError(null);
            setStep('password');
          }}
          style={styles.passwordLinkWrap}
        >
          <Text style={styles.privacyLink}>Sign in with password</Text>
        </Pressable>

        {PRIVACY_POLICY_URL ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => Linking.openURL(PRIVACY_POLICY_URL as string)}
            style={styles.privacyLinkWrap}
          >
            <Text style={styles.privacyLink}>Privacy Policy</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(scale: number) {
  return StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing['3xl'],
  },
  wordmark: {
    textAlign: 'center',
    color: colors.navy,
    fontWeight: '600',
    fontSize: (19) * scale,
    fontFamily: fonts.display,
    letterSpacing: 4,
    textTransform: 'uppercase',
    marginBottom: spacing.md,
  },
  heroWrap: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    backgroundColor: colors.tealL,
    maxHeight: 160,
  },
  hero: {
    width: '100%',
    height: 160,
    resizeMode: 'cover',
  },
  title: {
    fontFamily: fonts.display,
    fontWeight: '600',
    fontSize: (30) * scale,
    color: colors.navy,
    lineHeight: (36) * scale,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  body: {
    fontSize: (bodyFontSize) * scale,
    color: colors.textM,
    lineHeight: (24) * scale,
    textAlign: 'center',
    marginBottom: spacing.lg,
    fontFamily: fonts.body,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  pill: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  pillText: {
    fontSize: (minFontSize) * scale,
    fontWeight: '600',
    fontFamily: fonts.body,
  },
  heading: {
    fontFamily: fonts.display,
    fontWeight: '600',
    fontSize: (26) * scale,
    color: colors.navy,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  backBtn: {
    width: 'auto',
    minWidth: 110,
    alignSelf: 'flex-start',
    marginBottom: spacing.lg,
  },
  input: {
    minHeight: 56,
    borderWidth: 2.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    fontSize: (19) * scale,
    color: colors.text,
    fontFamily: fonts.body,
    backgroundColor: '#fff',
    marginBottom: spacing.lg,
  },
  // One row at 360dp and with Extra large text: boxes share the width (max 52dp each).
  codeBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: spacing.lg,
  },

  codeBox: {
    flex: 1,
    maxWidth: 52,
    height: 56,
    borderRadius: radius.sm,
    borderWidth: 3,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  codeBoxFilled: {
    borderColor: colors.teal,
    backgroundColor: colors.tealL,
  },
  codeBoxText: {
    fontSize: (24) * scale,
    fontWeight: '800',
    color: colors.navy,
    fontFamily: fonts.display,
  },
  errorBanner: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    backgroundColor: colors.errorL,
    borderWidth: 2,
    borderColor: colors.error,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: spacing.lg,
  },
  errorText: {
    flex: 1,
    color: colors.error,
    fontSize: (minFontSize + 1) * scale,
    fontWeight: '600',
    fontFamily: fonts.body,
  },
  resendLink: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  resendText: {
    fontSize: (16) * scale,
    fontWeight: '700',
    color: colors.navy,
    fontFamily: fonts.body,
  },
  resendTextDisabled: {
    color: colors.textM,
  },
  privacyLinkWrap: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  passwordLinkWrap: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  passwordRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  passwordInput: { flex: 1 },
  showBtn: { minHeight: 56, minWidth: 72, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  showBtnText: { fontSize: bodyFontSize * scale, color: colors.navy, fontWeight: '700', fontFamily: fonts.body },
  privacyLink: {
    textAlign: 'center',
    fontSize: (minFontSize) * scale,
    color: colors.textM,
    fontFamily: fonts.body,
    textDecorationLine: 'underline',
  },
});
}

