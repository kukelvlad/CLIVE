import { Icon, PrimaryBtn, SecondaryBtn, bodyFontSize, colors, fonts, minFontSize, radius, spacing, touchTarget, useTextScale } from '@clive/design-system';
import { trackEvent, upsertProfile } from '@clive/supabase-client';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useRef, useState, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { usePlayer } from '../lib/PlayerContext';

const AGE_GROUPS = [
  { label: '55–59', num: 57 },
  { label: '60–64', num: 62 },
  { label: '65–69', num: 67 },
  { label: '70–74', num: 72 },
  { label: '75–79', num: 77 },
  { label: '80+', num: 82 },
];

type Errors = { name?: string; gender?: string; age?: string };

/**
 * "About you" — ported 1:1 from web `Onboarding` steps 1 (form) and 2
 * (confirmation). Web's step 0 (marketing welcome) is not ported here: that
 * content now lives on the mandatory registration screen, which runs before
 * this one (task 3.2/3.3 — registration first, then onboarding).
 */
export default function OnboardingScreen() {
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);
  const router = useRouter();
  const { authReady, authUser, player, setPlayer: setGlobalPlayer } = usePlayer();
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    trackEvent('onb_start');
  }, []);
  // Second onboarding step: the "Welcome" confirmation shown before the profile is saved.
  useEffect(() => {
    if (confirmed) trackEvent('onb_step_view', { step: 'confirm' });
  }, [confirmed]);
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'' | 'female' | 'male'>('');
  const [ageGroup, setAgeGroup] = useState('');
  const [ageCustom, setAgeCustom] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const nameRef = useRef<TextInput>(null);

  const finalAge = ageCustom.trim() ? ageCustom.trim() : ageGroup;
  const finalAgeNum = ageCustom.trim() ? parseInt(ageCustom, 10) : AGE_GROUPS.find((a) => a.label === ageGroup)?.num || 65;

  function validate(): boolean {
    const e: Errors = {};
    if (!name.trim() || name.trim().length < 2) e.name = 'Please enter your name (at least 2 letters).';
    if (!gender) e.gender = 'Please choose your gender.';
    if (!finalAge) e.age = 'Please select or enter your age.';
    if (ageCustom.trim()) {
      const n = parseInt(ageCustom, 10);
      if (isNaN(n) || n < 18 || n > 120) e.age = 'Please enter an age between 18 and 120.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleDone() {
    if (!authUser) return;
    setSaving(true);
    try {
      await upsertProfile({
        id: authUser.id,
        name: name.trim(),
        gender,
        age: finalAgeNum,
        age_group: finalAge,
      });
      setGlobalPlayer({ name: name.trim(), gender, age: finalAge, ageNum: finalAgeNum });
      trackEvent('onb_completed');
      router.replace('/');
    } finally {
      setSaving(false);
    }
  }

  // Session guard (same rule as the main menu): while the session check runs
  // show nothing; no session -> registration. A session with a profile
  // already saved shouldn't land back on this form.
  if (!authReady) return null;
  if (!authUser) return <Redirect href="/register" />;
  if (player) return <Redirect href="/" />;

  if (confirmed) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.centerScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarLetter}>{name.trim()[0]?.toUpperCase()}</Text>
            </View>
            <Text style={styles.welcomeTitle}>Welcome, {name.trim()}!</Text>
            <Text style={styles.body}>You're all set. Let's begin your first cognitive session.</Text>

            <View style={styles.summary}>
              {[
                ['Name', name.trim()],
                ['Gender', gender === 'female' ? 'Female' : 'Male'],
                ['Age', finalAge],
              ].map(([l, v]) => (
                <View key={l} style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>{l}</Text>
                  <Text style={styles.summaryValue}>{v}</Text>
                </View>
              ))}
            </View>

            <PrimaryBtn
              icon={<Ionicons name="arrow-forward" size={20} color="#fff" />}
              disabled={saving}
              onPress={handleDone}
            >
              {saving ? 'Saving…' : 'Open my dashboard'}
            </PrimaryBtn>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.centerScroll} showsVerticalScrollIndicator={false}>
        <View style={styles.cardWide}>
          <Text style={styles.heading}>About you</Text>
          <Text style={styles.subheading}>This personalises your training. Your progress is saved securely to your account so you never lose it. We never sell your data.</Text>

          {/* NAME */}
          <Text style={styles.fieldLabel}>Your first name</Text>
          <TextInput
            ref={nameRef}
            value={name}
            onChangeText={(v) => {
              setName(v);
              setErrors((e) => ({ ...e, name: undefined }));
            }}
            placeholder="e.g. Margaret"
            placeholderTextColor={colors.textM}
            autoComplete="given-name"
            style={[styles.input, errors.name && styles.inputError]}
          />
          {errors.name ? <ErrorLine text={errors.name} /> : null}

          {/* GENDER */}
          <Text style={[styles.fieldLabel, { marginTop: spacing.lg }]}>Gender</Text>
          <View style={styles.genderRow}>
            {[
              { v: 'female' as const, l: 'Female' },
              { v: 'male' as const, l: 'Male' },
            ].map((opt) => {
              const active = gender === opt.v;
              return (
                <Pressable
                  key={opt.v}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setGender(opt.v);
                    setErrors((e) => ({ ...e, gender: undefined }));
                  }}
                  style={[
                    styles.genderBtn,
                    { borderColor: errors.gender && !gender ? colors.error : active ? colors.teal : colors.border, backgroundColor: active ? colors.tealL : '#fff' },
                  ]}
                >
                  <Icon name="person" size={20} color={active ? colors.tealText : colors.textM} />
                  <Text style={[styles.genderLabel, { color: active ? colors.tealText : colors.textM }]}>{opt.l}</Text>
                </Pressable>
              );
            })}
          </View>
          {errors.gender ? <ErrorLine text={errors.gender} /> : null}

          {/* AGE */}
          <Text style={[styles.fieldLabel, { marginTop: spacing.lg }]}>Age group</Text>
          <View style={styles.ageGrid}>
            {AGE_GROUPS.map((ag) => {
              const active = ageGroup === ag.label && !ageCustom;
              return (
                <Pressable
                  key={ag.label}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setAgeGroup(ag.label);
                    setAgeCustom('');
                    setErrors((e) => ({ ...e, age: undefined }));
                  }}
                  style={[
                    styles.ageBtn,
                    { borderColor: errors.age && !finalAge ? colors.error : active ? colors.teal : colors.border, backgroundColor: active ? colors.tealL : '#fff' },
                  ]}
                >
                  <Text style={[styles.ageLabel, { color: active ? colors.tealText : colors.textM }]}>{ag.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.exactAgeRow}>
            <Text style={styles.exactAgeLabel}>Exact age:</Text>
            <TextInput
              value={ageCustom}
              onChangeText={(v) => {
                setAgeCustom(v);
                if (v) setAgeGroup('');
                setErrors((e) => ({ ...e, age: undefined }));
              }}
              placeholder="e.g. 68"
              placeholderTextColor={colors.textM}
              keyboardType="number-pad"
              accessibilityLabel="Enter exact age"
              style={[styles.exactAgeInput, { borderColor: ageCustom ? colors.teal : colors.border }]}
            />
          </View>
          {errors.age ? <ErrorLine text={errors.age} /> : null}

          <View style={{ height: spacing.lg }} />
          <PrimaryBtn icon={<Ionicons name="arrow-forward" size={20} color="#fff" />} onPress={() => validate() && setConfirmed(true)}>
            Continue
          </PrimaryBtn>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ErrorLine({ text }: { text: string }) {
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);
  return (
    <View style={styles.errorLine} accessibilityRole="alert">
      <Icon name="alert" size={16} color={colors.error} />
      <Text style={styles.errorText}>{text}</Text>
    </View>
  );
}

function makeStyles(scale: number) {
  return StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  centerScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing['2xl'],
    alignItems: 'center',
  },
  cardWide: {
    width: '100%',
    maxWidth: 640,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
  },
  avatarCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.tealL,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  avatarLetter: {
    fontWeight: '700',
    color: colors.tealText,
    fontSize: (30) * scale,
    fontFamily: fonts.display,
  },
  welcomeTitle: {
    fontFamily: fonts.display,
    fontWeight: '600',
    fontSize: (28) * scale,
    color: colors.navy,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  body: {
    fontSize: (bodyFontSize) * scale,
    color: colors.textM,
    lineHeight: (26) * scale,
    textAlign: 'center',
    marginBottom: spacing.xl,
    fontFamily: fonts.body,
  },
  summary: {
    width: '100%',
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing['2xl'],
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  summaryLabel: { fontSize: (bodyFontSize) * scale, color: colors.textM, fontWeight: '600', fontFamily: fonts.body },
  summaryValue: { fontSize: (bodyFontSize) * scale, fontWeight: '700', color: colors.navy, fontFamily: fonts.body },
  heading: {
    fontFamily: fonts.display,
    fontWeight: '600',
    fontSize: (24) * scale,
    color: colors.navy,
    marginBottom: 4,
  },
  subheading: {
    fontSize: (minFontSize + 1) * scale,
    color: colors.textM,
    marginBottom: spacing.lg,
    lineHeight: (20) * scale,
    fontFamily: fonts.body,
  },
  fieldLabel: {
    fontSize: (bodyFontSize) * scale,
    fontWeight: '700',
    color: colors.navy,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    fontFamily: fonts.body,
  },
  input: {
    minHeight: touchTarget,
    borderWidth: 2.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    fontSize: (19) * scale,
    color: colors.text,
    fontFamily: fonts.body,
    backgroundColor: '#fff',
  },
  inputError: {
    borderColor: colors.error,
    backgroundColor: colors.errorL,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 10,
  },
  genderBtn: {
    flex: 1,
    minHeight: touchTarget,
    borderWidth: 2.5,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  genderLabel: {
    fontSize: (bodyFontSize) * scale,
    fontWeight: '700',
    fontFamily: fonts.display,
  },
  ageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: spacing.md,
  },
  ageBtn: {
    flexBasis: '31%',
    flexGrow: 1,
    minHeight: touchTarget,
    borderWidth: 2.5,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ageLabel: {
    fontSize: (bodyFontSize) * scale,
    fontWeight: '700',
    fontFamily: fonts.display,
  },
  exactAgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  exactAgeLabel: {
    fontSize: (bodyFontSize) * scale,
    color: colors.textM,
    fontWeight: '600',
    fontFamily: fonts.body,
  },
  exactAgeInput: {
    flex: 1,
    minHeight: touchTarget,
    borderWidth: 2.5,
    borderRadius: radius.sm,
    paddingHorizontal: 16,
    fontSize: (18) * scale,
    color: colors.text,
    textAlign: 'center',
    fontFamily: fonts.body,
  },
  errorLine: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    marginTop: 6,
  },
  errorText: {
    fontSize: (minFontSize + 1) * scale,
    color: colors.error,
    fontWeight: '600',
    fontFamily: fonts.body,
  },
});
}

