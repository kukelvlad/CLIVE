import {
  Card,
  Icon,
  PrimaryBtn,
  Screen,
  SecondaryBtn,
  bodyFontSize,
  colors,
  fonts,
  minFontSize,
  radius,
  spacing,
  touchTarget,
  useTextScale,
} from '@clive/design-system';
import { supabase, upsertProfile } from '@clive/supabase-client';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { computeStreak, pct, type SessionRow } from '../lib/analytics';
import { usePlayer } from '../lib/PlayerContext';

const AGE_GROUPS = [
  { label: '55–59', num: 57 },
  { label: '60–64', num: 62 },
  { label: '65–69', num: 67 },
  { label: '70–74', num: 72 },
  { label: '75–79', num: 77 },
  { label: '80+', num: 82 },
];

type Errors = { name?: string; age?: string };
type AchievementIcon = 'star' | 'flashlight' | 'mind' | 'compass';

export default function ProfileScreen() {
  const router = useRouter();
  const { authReady, authUser, player, setPlayer, refreshProfile } = usePlayer();
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);

  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(player?.name ?? '');
  const [gender, setGender] = useState(player?.gender ?? 'female');
  const isPreset = AGE_GROUPS.some((a) => a.label === player?.age);
  const [ageGroup, setAgeGroup] = useState(isPreset ? player?.age ?? '' : '');
  const [ageCustom, setAgeCustom] = useState(isPreset ? '' : String(player?.ageNum ?? ''));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authUser) return;
      const { data } = await supabase.from('sessions').select('exercise_id,score,total,played_at').eq('user_id', authUser.id).order('played_at', { ascending: true });
      if (active) setSessions((data as SessionRow[] | null) || []);
    })();
    return () => {
      active = false;
    };
  }, [authUser]);

  const goBack = () => router.back();

  if (!authReady) return null;
  if (!authUser) return <Redirect href="/register" />;
  if (!player) return <Redirect href="/onboarding" />;

  const total = sessions ? sessions.length : 0;
  const streak = sessions ? computeStreak(sessions) : 0;
  const avgAcc = sessions && sessions.length ? Math.round(sessions.reduce((a, s) => a + pct(s.score, s.total), 0) / sessions.length) : 0;
  const weekCutoff = new Date();
  weekCutoff.setDate(weekCutoff.getDate() - 7);
  const weekCount = sessions ? sessions.filter((s) => new Date(s.played_at) >= weekCutoff).length : 0;
  const bestAcc = sessions && sessions.length ? Math.max(...sessions.map((s) => pct(s.score, s.total))) : 0;

  const achievements: { icon: AchievementIcon; label: string; desc: string; unlocked: boolean }[] = [
    { icon: 'star', label: 'Getting Started', desc: 'Complete your first session', unlocked: total >= 1 },
    { icon: 'flashlight', label: 'On a Roll', desc: 'Reach a 3-day streak', unlocked: streak >= 3 },
    { icon: 'mind', label: 'Focused Mind', desc: 'Score 85%+ in a session', unlocked: bestAcc >= 85 },
    { icon: 'compass', label: 'Week Warrior', desc: '5 sessions in one week', unlocked: weekCount >= 5 },
  ];

  function validate(): Errors {
    const e: Errors = {};
    const finalAge = ageCustom.trim() || ageGroup;
    if (!name.trim() || name.trim().length < 2) e.name = 'Please enter your name (at least 2 letters).';
    if (!finalAge) e.age = 'Please select or enter your age.';
    if (ageCustom.trim()) {
      const n = parseInt(ageCustom, 10);
      if (isNaN(n) || n < 18 || n > 120) e.age = 'Please enter an age between 18 and 120.';
    }
    return e;
  }

  async function saveProfile() {
    if (!authUser || !player) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    const finalAge = ageCustom.trim() || ageGroup;
    const finalAgeNum = ageCustom.trim() ? parseInt(ageCustom, 10) : AGE_GROUPS.find((a) => a.label === ageGroup)?.num || player.ageNum;
    setSaving(true);
    try {
      await upsertProfile({ id: authUser.id, name: name.trim(), gender, age: finalAgeNum, age_group: finalAge });
      setPlayer({ name: name.trim(), gender, age: finalAge, ageNum: finalAgeNum });
      await refreshProfile();
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen player={player} title="Profile" onBack={goBack} headerColor={colors.teal}>
      <Card style={{ marginBottom: 20 }}>
        <View style={styles.headerPad}>
          <View style={styles.avatarCircle}>
            <Icon name="person" size={40} color={colors.teal} />
          </View>
          {!editing ? (
            <>
              <Text style={styles.name}>{player.name}</Text>
              <Text style={styles.subline}>
                {player.gender === 'female' ? 'Female' : 'Male'} · {player.age}
              </Text>
              <SecondaryBtn onPress={() => setEditing(true)} style={styles.editBtn}>
                Edit profile
              </SecondaryBtn>
            </>
          ) : (
            <View style={{ width: '100%' }}>
              <Text style={styles.fieldLabel}>Name</Text>
              <TextInput
                value={name}
                onChangeText={(v) => {
                  setName(v);
                  setErrors((er) => ({ ...er, name: undefined }));
                }}
                accessibilityLabel="Name"
                style={[styles.input, errors.name && styles.inputError]}
              />
              {errors.name ? (
                <View style={styles.errorLine}>
                  <Icon name="alert" size={14} color={colors.error} />
                  <Text style={styles.errorText}>{errors.name}</Text>
                </View>
              ) : null}

              <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Gender</Text>
              <View style={styles.genderRow}>
                {[{ v: 'female', l: 'Female' }, { v: 'male', l: 'Male' }].map((o) => (
                  <Pressable
                    key={o.v}
                    accessibilityRole="button"
                    accessibilityState={{ selected: gender === o.v }}
                    onPress={() => setGender(o.v)}
                    style={[styles.genderBtn, { borderColor: gender === o.v ? colors.teal : colors.border, backgroundColor: gender === o.v ? colors.tealL : '#fff' }]}
                  >
                    <Text style={[styles.genderLabel, { color: gender === o.v ? colors.tealText : colors.textM }]}>{o.l}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Age group</Text>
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
                        setErrors((er) => ({ ...er, age: undefined }));
                      }}
                      style={[styles.ageBtn, { borderColor: active ? colors.teal : colors.border, backgroundColor: active ? colors.tealL : '#fff' }]}
                    >
                      <Text style={styles.ageLabel}>{ag.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {errors.age ? (
                <View style={styles.errorLine}>
                  <Icon name="alert" size={14} color={colors.error} />
                  <Text style={styles.errorText}>{errors.age}</Text>
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.lg }}>
                <SecondaryBtn
                  onPress={() => {
                    setEditing(false);
                    setErrors({});
                  }}
                >
                  Cancel
                </SecondaryBtn>
                <PrimaryBtn color={colors.tealBtn} disabled={saving} onPress={saveProfile}>
                  {saving ? 'Saving…' : 'Save'}
                </PrimaryBtn>
              </View>
            </View>
          )}
        </View>
      </Card>

      <Card style={{ marginBottom: 20 }}>
        <View style={styles.cardPad}>
          <Text style={styles.sectionTitle}>Your journey</Text>
          <View style={styles.journeyGrid}>
            {[
              ['Sessions', String(total), colors.navy],
              ['Day streak', String(streak), colors.goldText],
              ['Avg accuracy', `${avgAcc}%`, colors.tealText],
            ].map(([l, v, c]) => (
              <View key={l} style={styles.journeyBox}>
                <Text style={[styles.journeyValue, { color: c }]}>{v}</Text>
                <Text style={styles.journeyLabel}>{l}</Text>
              </View>
            ))}
          </View>
        </View>
      </Card>

      <Card style={{ marginBottom: 20 }}>
        <View style={styles.cardPad}>
          <Text style={styles.sectionTitle}>Achievements</Text>
          <View style={styles.badgeGrid}>
            {achievements.map((a) => (
              // Locked badges used opacity 0.45 (text ~2:1). Now full-contrast text, a dashed
              // outline and an explicit "Locked" line instead of fading everything.
              <View key={a.label} style={styles.badge} accessibilityLabel={`${a.label}${a.unlocked ? '' : ' (locked)'}: ${a.desc}`}>
                <View
                  style={[
                    styles.badgeIconWrap,
                    a.unlocked
                      ? { backgroundColor: colors.tealL, borderColor: colors.teal }
                      : { backgroundColor: colors.bg, borderColor: colors.textM, borderStyle: 'dashed' },
                  ]}
                >
                  <Icon name={a.icon} size={26} color={a.unlocked ? colors.teal : colors.textM} />
                </View>
                <Text style={styles.badgeLabel}>{a.label}</Text>
                <Text style={styles.badgeDesc}>{a.desc}</Text>
                {!a.unlocked ? (
                  <View style={styles.lockedRow}>
                    <Ionicons name="lock-closed" size={14} color={colors.textM} />
                    <Text style={styles.lockedText}>Locked</Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        </View>
      </Card>

      <Card>
        <View style={{ padding: 4 }}>
          {[
            { label: 'Insights', icon: 'stats-chart' as const, onPress: () => router.push('/insights') },
            { label: 'Settings', icon: 'settings-outline' as const, onPress: () => router.push('/settings') },
            { label: 'Help Center', icon: 'help-circle-outline' as const, onPress: () => router.push('/help') },
          ].map((row, i) => (
            <Pressable key={row.label} onPress={row.onPress} accessibilityRole="button" style={[styles.navRow, i < 2 && styles.navRowBorder]}>
              <Ionicons name={row.icon} size={20} color={colors.navy} />
              <Text style={styles.navRowLabel}>{row.label}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textM} />
            </Pressable>
          ))}
        </View>
      </Card>

      <Text style={styles.versionText}>CLIVE v1.0</Text>
    </Screen>
  );
}

function makeStyles(scale: number) {
  return StyleSheet.create({
    headerPad: { padding: 24, alignItems: 'center' },
    avatarCircle: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.tealL, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
    name: { fontFamily: fonts.display, fontWeight: '700', fontSize: 22 * scale, color: colors.navy, marginBottom: 4 },
    subline: { fontSize: minFontSize * scale, color: colors.textM, marginBottom: spacing.lg, fontFamily: fonts.body },
    editBtn: { width: 'auto', minWidth: 170, minHeight: touchTarget },
    fieldLabel: { fontSize: (minFontSize + 1) * scale, fontWeight: '700', color: colors.navy, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5, fontFamily: fonts.body },
    input: { minHeight: touchTarget, borderWidth: 2.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 16, fontSize: 19 * scale, color: colors.text, marginBottom: 6, fontFamily: fonts.body, backgroundColor: '#fff' },
    inputError: { borderColor: colors.error, backgroundColor: colors.errorL },
    genderRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
    genderBtn: { flex: 1, minHeight: touchTarget, borderWidth: 2.5, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
    genderLabel: { fontSize: bodyFontSize * scale, fontWeight: '700', fontFamily: fonts.display },
    ageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
    ageBtn: { flexBasis: '31%', flexGrow: 1, minHeight: touchTarget, borderWidth: 2.5, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
    ageLabel: { fontSize: bodyFontSize * scale, fontWeight: '700', color: colors.navy, fontFamily: fonts.display },
    errorLine: { flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 6, marginBottom: 6 },
    errorText: { fontSize: (minFontSize + 1) * scale, color: colors.error, fontWeight: '600', fontFamily: fonts.body },
    cardPad: { padding: spacing.lg },
    sectionTitle: { fontWeight: '700', color: colors.navy, fontSize: (bodyFontSize + 1) * scale, marginBottom: 14, fontFamily: fonts.display },
    journeyGrid: { flexDirection: 'row', gap: 10 },
    journeyBox: { flex: 1, alignItems: 'center', backgroundColor: colors.bg, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 6 },
    journeyValue: { fontSize: 22 * scale, fontWeight: '800', fontFamily: fonts.display },
    journeyLabel: { fontSize: minFontSize * scale, color: colors.textM, marginTop: 2, fontWeight: '600', textAlign: 'center', fontFamily: fonts.body },
    badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, columnGap: 8 },
    badge: { flexBasis: '47%', flexGrow: 1, alignItems: 'center', paddingHorizontal: 4 },
    badgeIconWrap: { width: 56, height: 56, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
    badgeLabel: { fontSize: minFontSize * scale, fontWeight: '700', color: colors.navy, marginBottom: 2, textAlign: 'center', fontFamily: fonts.body },
    lockedRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
    lockedText: { fontSize: minFontSize * scale, color: colors.textM, fontWeight: '700', fontFamily: fonts.bodyBold },
    badgeDesc: { fontSize: minFontSize * scale, color: colors.textM, lineHeight: 17 * scale, textAlign: 'center', fontFamily: fonts.body },
    navRow: { width: '100%', minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14 },
    navRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    navRowLabel: { flex: 1, fontSize: bodyFontSize * scale, fontWeight: '700', color: colors.navy, fontFamily: fonts.body },
    versionText: { textAlign: 'center', fontSize: minFontSize * scale, color: colors.textM, marginTop: 18, fontFamily: fonts.body },
  });
}
