import { EXERCISES, type ExerciseMeta } from '@clive/exercises';
import { Illustration, PrimaryBtn, SecondaryBtn, bodyFontSize, colors, fonts, minFontSize, radius, spacing, touchTarget, useTextScale } from '@clive/design-system';
import { supabase, trackEvent } from '@clive/supabase-client';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useRef, useState, useMemo } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ILLUSTRATIONS, exerciseIcon } from '../lib/illustrations';
import { LevelPill } from '../lib/LevelBits';
import { usePlayer } from '../lib/PlayerContext';
import { computeLevel, useProgressRows } from '../lib/progress';
import { formatTime, markReminderAsked, setRemindersEnabled, useReminderPrefs } from '../lib/reminders';


/**
 * Main menu / dashboard — ported 1:1 from web `Menu`/`GameCard`. This is also
 * the root route's gatekeeper: while `@clive/supabase-client` auth state is
 * loading it shows a splash-like loading view, then redirects to
 * `/register` (no session) or `/onboarding` (session but no `profiles` row),
 * or renders the menu itself once both exist — mirroring web's `App()`
 * screen switch, adapted to expo-router's file-based routes.
 */
export default function MenuScreen() {
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);
  const router = useRouter();
  const { authReady, authUser, player } = usePlayer();
  const [sessionCount, setSessionCount] = useState<number | null>(null);
  const [todayCount, setTodayCount] = useState<number | null>(null);
  const progressRows = useProgressRows();
  const reminderPrefs = useReminderPrefs();
  const [reminderBusy, setReminderBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authUser) return;
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const [{ count }, { count: today }] = await Promise.all([
        supabase.from('sessions').select('*', { count: 'exact', head: true }).eq('user_id', authUser.id),
        supabase
          .from('sessions')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', authUser.id)
          .gte('played_at', startOfToday.toISOString()),
      ]);
      if (active) {
        setSessionCount(count ?? 0);
        setTodayCount(today ?? 0);
      }
    })();
    return () => {
      active = false;
    };
  }, [authUser]);

  // reminder_prompt "shown": once per visit of the home screen that displays the offer.
  const offerVisible = !!reminderPrefs && !reminderPrefs.asked && Math.max(sessionCount ?? 0, progressRows?.length ?? 0) > 0;
  const promptShown = useRef(false);
  useEffect(() => {
    if (offerVisible && !promptShown.current) {
      promptShown.current = true;
      trackEvent('reminder_prompt', { action: 'shown', source: 'home' });
    }
  }, [offerVisible]);

  if (!authReady) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="#fff" size="large" />
        <Text style={styles.loadingText}>CLIVE</Text>
      </View>
    );
  }

  if (!authUser) return <Redirect href="/register" />;
  if (!player) return <Redirect href="/onboarding" />;

  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const today: ExerciseMeta = EXERCISES[new Date().getDate() % EXERCISES.length];
  const playedCount = Math.max(sessionCount ?? 0, progressRows?.length ?? 0);
  // Offer the daily reminder once, on the dashboard after the first finished session.
  const showReminderPrompt = !!reminderPrefs && !reminderPrefs.asked && playedCount > 0;

  async function acceptReminder() {
    setReminderBusy(true);
    try {
      await setRemindersEnabled(true, 'home');
    } finally {
      setReminderBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.wordmark}>CLIVE</Text>
        <View style={styles.headerIcons}>
          <Pressable
            onPress={() => router.push('/insights')}
            accessibilityRole="button"
            accessibilityLabel="Insights"
            style={styles.headerIconBtn}
          >
            <Ionicons name="stats-chart" size={22} color={colors.navy} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/profile')}
            accessibilityRole="button"
            accessibilityLabel={`Profile — ${player.name}`}
            style={styles.headerIconBtn}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarLetter}>{(player.name || '?').trim()[0]?.toUpperCase()}</Text>
            </View>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.greeting}>
          {timeGreeting}, {player.name}
        </Text>
        <Text style={styles.tagline}>Consistency today. Confidence tomorrow.</Text>

        {/* Today's session — hero card */}
        <View style={styles.heroCard}>
          <View style={styles.heroCardTop}>
            <Text style={styles.heroLabel}>Today's session</Text>
            <Text style={styles.heroTitle}>{today.title}</Text>
            <Text style={[styles.heroDomain, { color: today.colorToken === 'teal' ? colors.tealText : colors.goldText }]}>
              {today.domain}
            </Text>
          </View>
          <Illustration source={ILLUSTRATIONS.dashboard_coastal_path} style={styles.heroImage} />
          <View style={styles.heroCardBottom}>
            <Pressable
              onPress={() => router.push(`/games/${today.id}` as never)}
              accessibilityRole="button"
              style={styles.heroBtn}
            >
              <Ionicons name={todayCount ? 'arrow-forward' : 'play'} size={18} color="#fff" />
              {/* "Continue" only once something was played today; a new day / new user sees "Start". */}
              <Text style={styles.heroBtnLabel}>{todayCount ? 'Continue session' : "Start today's session"}</Text>
            </Pressable>
          </View>
        </View>

        {playedCount > 0 ? (
          <Pressable
            onPress={() => router.push('/insights')}
            accessibilityRole="button"
            accessibilityLabel={`${playedCount} sessions completed so far. See your progress and levels`}
            style={styles.sessionCountCard}
          >
            <Text style={styles.sessionCountNum}>{playedCount}</Text>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.sessionCountLabel}>session{playedCount === 1 ? '' : 's'} completed so far</Text>
              <Text style={styles.progressLink}>See your progress</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.tealText} />
          </Pressable>
        ) : null}

        {/* Cognitive age test CTA */}
        <Pressable onPress={() => router.push('/cognitive-age-test')} accessibilityRole="button" style={styles.cogBanner}>
          <Illustration source={ILLUSTRATIONS.leaf_symbol} size={30} />
          <View style={{ flex: 1 }}>
            <Text style={styles.cogTitle}>Test Your Cognitive Age</Text>
            <Text style={styles.cogSub}>A ~60-second check-in</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color={colors.tealText} />
        </Pressable>

        <Text style={styles.exercisesHeading}>Exercises</Text>
        <View style={styles.exercisesGrid}>
          {EXERCISES.map((exercise) => (
            <GameCard
              key={exercise.id}
              exercise={exercise}
              level={progressRows ? computeLevel(progressRows, exercise.id) : null}
              onPress={() => router.push(`/games/${exercise.id}` as never)}
            />
          ))}
        </View>

      </ScrollView>

      <Modal visible={showReminderPrompt} transparent animationType="fade" onRequestClose={() => markReminderAsked()}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Ionicons name="notifications-outline" size={30} color={colors.tealText} />
            <Text style={styles.modalTitle}>A gentle daily reminder?</Text>
            <Text style={styles.modalBody}>
              We can remind you at {formatTime(reminderPrefs?.hour ?? 10, reminderPrefs?.minute ?? 0)} each day to do a few minutes of practice. You can change the time or turn it off in Settings.
            </Text>
            <View style={{ gap: 10 }}>
              <PrimaryBtn color={colors.navy} disabled={reminderBusy} onPress={acceptReminder}>
                Yes, remind me
              </PrimaryBtn>
              <SecondaryBtn disabled={reminderBusy} onPress={() => markReminderAsked()}>
                Not now
              </SecondaryBtn>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function GameCard({ exercise, level, onPress }: { exercise: ExerciseMeta; level: number | null; onPress: () => void }) {
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);
  const accent = exercise.colorToken === 'teal' ? colors.teal : colors.mint;
  const accentText = exercise.colorToken === 'teal' ? colors.tealText : colors.goldText;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Play ${exercise.title} — ${exercise.domain}${level ? `, level ${level}` : ''}`}
      style={styles.card}
    >
      <View style={[styles.cardStripe, { backgroundColor: accent }]} />
      <View style={styles.cardBody}>
        <View style={styles.cardIconWrap}>
          <Illustration source={exerciseIcon(exercise.id)} size={34} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.cardTitle}>{exercise.title}</Text>
          <Text style={[styles.cardDomain, { color: accentText }]}>{exercise.domain}</Text>
          {level ? <LevelPill level={level} color={accentText} bg={exercise.colorToken === 'teal' ? colors.tealL : colors.mintL} /> : null}
          <Text style={styles.cardDesc} numberOfLines={2}>
            {exercise.desc}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function makeStyles(scale: number) {
  return StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  loadingText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: (22) * scale,
    fontFamily: fonts.display,
    letterSpacing: 4,
    textTransform: 'uppercase',
  },
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    minHeight: 68,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  wordmark: {
    color: colors.navy,
    fontWeight: '600',
    fontSize: (20) * scale,
    fontFamily: fonts.display,
    letterSpacing: 3,
    textTransform: 'uppercase',
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerIconBtn: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: touchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.tealL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontWeight: '700',
    color: colors.tealText,
    fontFamily: fonts.display,
    fontSize: (17) * scale,
  },
  scroll: {
    maxWidth: 820,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  greeting: {
    fontFamily: fonts.display,
    color: colors.navy,
    fontSize: (26) * scale,
    fontWeight: '600',
    marginBottom: 4,
  },
  tagline: {
    fontSize: (bodyFontSize) * scale,
    color: colors.textM,
    marginBottom: spacing.lg,
    fontFamily: fonts.body,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    overflow: 'hidden',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  heroCardTop: {
    padding: spacing.lg,
    paddingBottom: 0,
  },
  heroLabel: {
    fontSize: (minFontSize) * scale,
    fontWeight: '700',
    color: colors.textM,
    letterSpacing: 0.5,
    marginBottom: 6,
    fontFamily: fonts.body,
  },
  heroTitle: {
    fontFamily: fonts.display,
    fontWeight: '600',
    fontSize: (20) * scale,
    color: colors.navy,
    marginBottom: 3,
  },
  heroDomain: {
    fontSize: (minFontSize) * scale,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
    fontFamily: fonts.body,
  },
  heroImage: {
    width: '100%',
    height: 120,
    resizeMode: 'cover',
  },
  heroCardBottom: {
    padding: spacing.lg,
  },
  heroBtn: {
    minHeight: touchTarget,
    borderRadius: radius.xl,
    backgroundColor: colors.navy,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  heroBtnLabel: {
    color: '#fff',
    fontSize: (bodyFontSize) * scale,
    fontWeight: '600',
    fontFamily: fonts.body,
  },
  sessionCountCard: {
    minHeight: touchTarget,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sessionCountNum: {
    fontFamily: fonts.display,
    fontWeight: '600',
    fontSize: (22) * scale,
    color: colors.navy,
  },
  progressLink: {
    fontSize: (minFontSize + 1) * scale,
    color: colors.tealText,
    fontWeight: '700',
    fontFamily: fonts.body,
    marginTop: 2,
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(31,42,50,0.5)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 24, maxWidth: 420, width: '100%', gap: 10 },
  modalTitle: { fontFamily: fonts.display, fontWeight: '700', fontSize: 22 * scale, color: colors.navy },
  modalBody: { fontSize: bodyFontSize * scale, color: colors.textM, lineHeight: 24 * scale, marginBottom: spacing.sm, fontFamily: fonts.body },
  sessionCountLabel: {
    fontSize: (minFontSize + 1) * scale,
    color: colors.textM,
    fontWeight: '600',
    fontFamily: fonts.body,
  },
  cogBanner: {
    minHeight: touchTarget + 8,
    borderWidth: 1.5,
    borderColor: `${colors.mint}55`,
    borderRadius: radius.lg,
    backgroundColor: colors.mintL,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  cogTitle: {
    fontWeight: '700',
    fontSize: (bodyFontSize) * scale,
    color: colors.navy,
    fontFamily: fonts.display,
    marginBottom: 1,
  },
  cogSub: {
    fontSize: (minFontSize) * scale,
    color: colors.textM,
    fontFamily: fonts.body,
  },
  exercisesHeading: {
    fontFamily: fonts.display,
    fontWeight: '600',
    fontSize: (17) * scale,
    color: colors.navy,
    marginBottom: spacing.sm,
  },
  exercisesGrid: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
    minHeight: touchTarget + 20,
  },
  cardStripe: {
    height: 4,
    width: '100%',
  },
  cardBody: {
    padding: spacing.md,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  cardIconWrap: {
    width: 56,
    height: 56,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardTitle: {
    fontFamily: fonts.display,
    fontSize: (bodyFontSize) * scale,
    fontWeight: '600',
    color: colors.navy,
    marginBottom: 1,
  },
  cardDomain: {
    fontSize: (minFontSize) * scale,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
    fontFamily: fonts.body,
  },
  cardDesc: {
    fontSize: (minFontSize + 1) * scale,
    color: colors.textM,
    lineHeight: (19) * scale,
    fontFamily: fonts.body,
  },
});
}

