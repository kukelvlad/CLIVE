import {
  Card,
  Illustration,
  PrimaryBtn,
  Screen,
  bodyFontSize,
  colors,
  fonts,
  minFontSize,
  radius,
  spacing,
  touchTarget,
  useTextScale,
} from '@clive/design-system';
import { EXERCISES } from '@clive/exercises';
import { supabase, trackEvent } from '@clive/supabase-client';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { buildBuckets, computeStreak, pct, type SessionRow } from '../lib/analytics';
import { ILLUSTRATIONS, exerciseIcon } from '../lib/illustrations';
import { LevelChart } from '../lib/LevelBits';
import { AGE_GROUP_LABELS, SHOW_AGE_NORMS, ageGroupIndex, typicalLevel } from '../lib/levelNorms';
import { usePlayer } from '../lib/PlayerContext';
import { LEVEL_MAX, computeLevel, levelHistory, loadProgress, useProgressRows } from '../lib/progress';

export default function InsightsScreen() {
  const router = useRouter();
  const { authReady, authUser, player } = usePlayer();
  const scale = useTextScale();
  // In-app text size × the system font size: stack the Strength/Opportunity cards when the combined scale is large.
  const { fontScale } = useWindowDimensions();
  const stackTags = scale * fontScale > 1.1;
  const styles = useMemo(() => makeStyles(scale, stackTags), [scale, stackTags]);

  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [latestCog, setLatestCog] = useState<{ cognitive_age: number; taken_at: string } | null>(null);
  const [range, setRange] = useState<7 | 30>(7);
  const progressRows = useProgressRows();

  useEffect(() => {
    // Fresh read so levels match the server after other devices / sessions.
    loadProgress(true).catch(() => undefined);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authUser) return;
      const { data } = await supabase.from('sessions').select('exercise_id,score,total,played_at').eq('user_id', authUser.id).order('played_at', { ascending: true });
      if (active) setSessions((data as SessionRow[] | null) || []);
      const { data: cog } = await supabase.from('cognitive_age_tests').select('cognitive_age,taken_at').eq('user_id', authUser.id).order('taken_at', { ascending: false }).limit(1).maybeSingle();
      if (active && cog) setLatestCog(cog as { cognitive_age: number; taken_at: string });
    })();
    return () => {
      active = false;
    };
  }, [authUser]);

  // insights_view: once per visit to the screen (switching 7/30 days is not a new visit).
  const viewed = useRef(false);
  useEffect(() => {
    if (viewed.current || !authReady || !authUser || !player) return;
    viewed.current = true;
    trackEvent('insights_view', { range_days: range });
  }, [authReady, authUser, player, range]);

  const goBack = () => router.replace('/');
  function goPlay(id: string) {
    if (id === 'cogtest') router.push('/cognitive-age-test');
    else router.push(`/games/${id}` as never);
  }

  if (!authReady) return null;
  if (!authUser) return <Redirect href="/register" />;
  if (!player) return <Redirect href="/onboarding" />;

  if (sessions === null) {
    return (
      <Screen player={player} title="Insights" onBack={goBack} headerColor={colors.navy}>
        <Text style={styles.loadingText}>Loading your progress…</Text>
      </Screen>
    );
  }

  if (sessions.length === 0) {
    return (
      <Screen player={player} title="Insights" onBack={goBack} headerColor={colors.navy}>
        <Card>
          <View style={styles.emptyPad}>
            <Illustration source={ILLUSTRATIONS.dashboard_coastal_path} style={styles.emptyImage} />
            <Text style={styles.emptyTitle}>No sessions yet</Text>
            <Text style={styles.emptyBody}>Complete your first exercise and your progress will appear here.</Text>
            <PrimaryBtn color={colors.navy} onPress={goBack}>
              Start an exercise
            </PrimaryBtn>
          </View>
        </Card>
      </Screen>
    );
  }

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - range);
  cutoff.setHours(0, 0, 0, 0);
  const rangeSessions = sessions.filter((s) => new Date(s.played_at) >= cutoff);
  const sessionCount = rangeSessions.length;
  const avgAcc = rangeSessions.length ? Math.round(rangeSessions.reduce((a, s) => a + pct(s.score, s.total), 0) / rangeSessions.length) : 0;
  const streak = computeStreak(sessions);
  const buckets = buildBuckets(range);

  const byGame = EXERCISES.map((g) => {
    const gs = sessions.filter((s) => s.exercise_id === g.id);
    if (!gs.length) return { ...g, avg: null as number | null, count: 0 };
    const avg = Math.round(gs.reduce((a, s) => a + pct(s.score, s.total), 0) / gs.length);
    return { ...g, avg, count: gs.length };
  });
  const withData = byGame.filter((g) => g.avg != null);
  const strength = withData.length >= 2 ? withData.reduce((a, b) => ((a.avg as number) >= (b.avg as number) ? a : b)) : null;
  const opportunity = withData.length >= 2 ? withData.reduce((a, b) => ((a.avg as number) <= (b.avg as number) ? a : b)) : null;

  const barData = buckets.map((b) => {
    const inRange = rangeSessions.filter((s) => {
      const d = new Date(s.played_at);
      return d >= b.start && d <= b.end;
    });
    if (!inRange.length) return { ...b, value: null as number | null };
    const avg = Math.round(inRange.reduce((a, s) => a + pct(s.score, s.total), 0) / inRange.length);
    return { ...b, value: avg };
  });
  const hasAnyBar = barData.some((d) => d.value != null);

  return (
    <Screen player={player} title="Insights" subtitle="Your progress" onBack={goBack} headerColor={colors.navy}>
      <View style={styles.rangeRow}>
        {([{ v: 7 as const, l: '7 days' }, { v: 30 as const, l: '30 days' }]).map((r) => (
          <Pressable
            key={r.v}
            accessibilityRole="button"
            accessibilityState={{ selected: range === r.v }}
            onPress={() => setRange(r.v)}
            style={[styles.rangeBtn, { borderColor: range === r.v ? colors.navy : colors.border, backgroundColor: range === r.v ? colors.navy : colors.surface }]}
          >
            <Text style={[styles.rangeBtnText, { color: range === r.v ? '#fff' : colors.textM }]}>{r.l}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.statsRow}>
        {[
          ['Sessions', String(sessionCount), colors.navy],
          ['Avg accuracy', `${avgAcc}%`, colors.tealText],
          ['Day streak', String(streak), colors.goldText],
        ].map(([l, v, c]) => (
          <View key={l} style={styles.statBox}>
            <Text style={[styles.statValue, { color: c }]}>{v}</Text>
            <Text style={styles.statLabel}>{l}</Text>
          </View>
        ))}
      </View>

      <LevelsCard rows={progressRows} ageNum={player.ageNum} ageLabel={player.age} onPlay={goPlay} />

      <Card style={{ marginBottom: 20 }}>
        <View style={styles.cardPad}>
          <Text style={styles.sectionTitle}>Accuracy over time</Text>
          {!hasAnyBar ? (
            <Text style={styles.noDataText}>Not enough sessions in this period yet.</Text>
          ) : (
            <View>
              <View style={styles.barChartRow} accessibilityRole="image" accessibilityLabel={`Accuracy by period: ${barData.map((d) => `${d.label} ${d.value != null ? d.value + '%' : 'no sessions'}`).join(', ')}`}>
                {barData.map((d, i) => (
                  <View key={i} style={styles.barCol}>
                    <View style={[styles.bar, { height: d.value != null ? `${Math.max(d.value, 4)}%` : 4, backgroundColor: d.value != null ? colors.teal : colors.border }]} />
                  </View>
                ))}
              </View>
              <View style={styles.barLabelRow}>
                {barData.map((d, i) => (
                  <Text key={i} style={styles.barLabel}>
                    {d.label}
                  </Text>
                ))}
              </View>
            </View>
          )}
        </View>
      </Card>

      <Card style={{ marginBottom: 20 }}>
        <View style={styles.cardPad}>
          <Text style={styles.sectionTitle}>By exercise</Text>
          {byGame.map((g) => (
            <View key={g.id} style={{ marginBottom: 14 }}>
              <View style={styles.byGameRow}>
                <View style={styles.byGameLabelWrap}>
                  <Illustration source={exerciseIcon(g.id)} size={22} />
                  <Text style={styles.byGameTitle} numberOfLines={1}>
                    {g.title}
                  </Text>
                </View>
                <Text style={[styles.byGameValue, { color: g.avg != null ? (g.colorToken === 'teal' ? colors.tealText : colors.goldText) : colors.textM }]}>
                  {g.avg != null ? `${g.avg}%` : 'No sessions yet'}
                </Text>
              </View>
              <View style={styles.byGameTrack}>
                <View style={[styles.byGameFill, { width: `${g.avg || 0}%`, backgroundColor: g.avg != null ? (g.colorToken === 'teal' ? colors.teal : colors.mint) : 'transparent' }]} />
              </View>
            </View>
          ))}
        </View>
      </Card>

      {strength && opportunity && strength.id !== opportunity.id ? (
        <View style={styles.strengthRow}>
          <Card style={stackTags ? undefined : { flex: 1 }}>
            <View style={styles.cardPad}>
              <Text style={[styles.tagLabel, { color: colors.success }]}>Strength</Text>
              <Text style={styles.tagTitle}>{strength.title}</Text>
              <Text style={styles.tagBody}>You're performing well here — keep it up.</Text>
              <Pressable onPress={() => goPlay(strength.id)} accessibilityRole="button" style={styles.tagLinkBtn}>
                <Text style={styles.tagLink}>Play again →</Text>
              </Pressable>
            </View>
          </Card>
          <Card style={stackTags ? undefined : { flex: 1 }}>
            <View style={styles.cardPad}>
              <Text style={[styles.tagLabel, { color: colors.goldText }]}>Opportunity</Text>
              <Text style={styles.tagTitle}>{opportunity.title}</Text>
              <Text style={styles.tagBody}>A little extra practice here could help.</Text>
              <Pressable onPress={() => goPlay(opportunity.id)} accessibilityRole="button" style={styles.tagLinkBtn}>
                <Text style={styles.tagLink}>Try it →</Text>
              </Pressable>
            </View>
          </Card>
        </View>
      ) : null}

      {latestCog ? (
        <Card style={{ marginBottom: 20 }}>
          <View style={[styles.cardPad, { flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.latestCogTitle}>Latest cognitive age</Text>
              <Text style={styles.latestCogDate}>Tested {new Date(latestCog.taken_at).toLocaleDateString()}</Text>
            </View>
            <Text style={styles.latestCogValue}>{Math.round(latestCog.cognitive_age)}</Text>
            <Pressable onPress={() => goPlay('cogtest')} accessibilityRole="button" style={styles.tagLinkBtn}>
              <Text style={styles.tagLink}>Retake →</Text>
            </Pressable>
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

/** Progress (PRODUCT_PLAN Этап 2): level per exercise over time + comparison with a typical level for the age group. */
function LevelsCard({ rows, ageNum, ageLabel, onPlay }: { rows: ReturnType<typeof useProgressRows>; ageNum: number; ageLabel: string; onPlay: (id: string) => void }) {
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);
  if (!rows) return null;
  const gi = ageGroupIndex(ageNum, ageLabel);
  const group = AGE_GROUP_LABELS[gi];
  return (
    <Card style={{ marginBottom: 20 }}>
      <View style={styles.cardPad}>
        <Text style={styles.sectionTitle}>Your levels</Text>
        <Text style={styles.levelsIntro}>Each exercise gets harder as you improve: score 90% or more twice in a row to move up a level.</Text>
        {EXERCISES.map((g, idx) => {
          const max = LEVEL_MAX[g.id];
          const hist = levelHistory(rows, g.id);
          const lvl = computeLevel(rows, g.id);
          const typical = typicalLevel(g.id, gi);
          const accent = g.colorToken === 'teal' ? colors.tealText : colors.goldText;
          let compare = '';
          if (SHOW_AGE_NORMS && hist.length) {
            if (lvl > typical) compare = `Above the typical level for ages ${group} (typical: ${typical})`;
            else if (lvl === typical) compare = `In line with the typical level for ages ${group} (typical: ${typical})`;
            else compare = `Typical for ages ${group}: Level ${typical}. Keep practising to build up.`;
          }
          return (
            <View key={g.id} style={[styles.levelBlock, idx < EXERCISES.length - 1 ? styles.levelBlockBorder : null]}>
              <View style={styles.byGameRow}>
                <View style={styles.byGameLabelWrap}>
                  <Illustration source={exerciseIcon(g.id)} size={22} />
                  <Text style={styles.byGameTitle}>{g.title}</Text>
                </View>
                <Text style={[styles.levelValue, { color: accent }]}>
                  Level {lvl} <Text style={styles.levelOf}>of {max}</Text>
                </Text>
              </View>
              <Text style={styles.levelDomain}>{g.domain}</Text>
              {hist.length ? (
                <>
                  <LevelChart
                    levels={hist.map((h) => h.level)}
                    max={max}
                    color={g.colorToken === 'teal' ? colors.teal : colors.mint}
                    label={`${g.title} level over your last ${Math.min(hist.length, 20)} sessions: ${hist.slice(-20).map((h) => h.level).join(', ')}`}
                  />
                  {compare ? <Text style={styles.compareText}>{compare}</Text> : null}
                </>
              ) : (
                <Pressable onPress={() => onPlay(g.id)} accessibilityRole="button" style={styles.tagLinkBtn}>
                  <Text style={styles.tagLink}>Not played yet — start at Level 1 →</Text>
                </Pressable>
              )}
            </View>
          );
        })}
        {SHOW_AGE_NORMS ? <Text style={styles.normsNote}>Typical levels are early estimates for this game, not a medical assessment.</Text> : null}
      </View>
    </Card>
  );
}

function makeStyles(scale: number, stackTags = false) {
  return StyleSheet.create({
    loadingText: { textAlign: 'center', paddingVertical: 60, color: colors.textM, fontSize: bodyFontSize * scale, fontFamily: fonts.body },
    emptyPad: { padding: 28, alignItems: 'center' },
    emptyImage: { width: '100%', height: 140, borderRadius: radius.lg, marginBottom: 20 },
    emptyTitle: { fontFamily: fonts.display, fontWeight: '700', fontSize: 22 * scale, color: colors.navy, marginBottom: 10, textAlign: 'center' },
    emptyBody: { fontSize: (bodyFontSize + 1) * scale, color: colors.textM, lineHeight: 24 * scale, marginBottom: spacing.xl, textAlign: 'center', fontFamily: fonts.body },
    rangeRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.lg },
    rangeBtn: { flex: 1, minHeight: touchTarget, borderRadius: radius.full, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    rangeBtnText: { fontWeight: '700', fontSize: bodyFontSize * scale, fontFamily: fonts.body },
    statsRow: { flexDirection: 'row', gap: 10, marginBottom: spacing.xl },
    statBox: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center', borderWidth: 1, borderColor: colors.borderLight },
    statValue: { fontSize: 24 * scale, fontWeight: '800', fontFamily: fonts.display },
    statLabel: { fontSize: minFontSize * scale, color: colors.textM, marginTop: 2, fontWeight: '600', textAlign: 'center', fontFamily: fonts.body },
    cardPad: { padding: spacing.lg },
    sectionTitle: { fontWeight: '700', color: colors.navy, fontSize: (bodyFontSize + 1) * scale, marginBottom: 14, fontFamily: fonts.display },
    noDataText: { textAlign: 'center', color: colors.textM, fontSize: bodyFontSize * scale, paddingVertical: 20, fontFamily: fonts.body },
    barChartRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 120, marginBottom: 8 },
    barCol: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', height: '100%' },
    bar: { width: '100%', maxWidth: 36, borderRadius: 6 },
    barLabelRow: { flexDirection: 'row', gap: 8 },
    barLabel: { flex: 1, textAlign: 'center', fontSize: minFontSize * scale, color: colors.textM, fontWeight: '600', fontFamily: fonts.body },
    byGameRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6, alignItems: 'center', gap: 8 },
    byGameLabelWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minWidth: 0 },
    byGameTitle: { fontSize: bodyFontSize * scale, fontWeight: '700', color: colors.navy, fontFamily: fonts.body, flexShrink: 1 },
    byGameValue: { fontSize: (minFontSize + 1) * scale, fontWeight: '700', fontFamily: fonts.body, flexShrink: 0 },
    byGameTrack: { height: 10, backgroundColor: '#EDE7DC', borderRadius: 6, overflow: 'hidden' },
    byGameFill: { height: '100%', borderRadius: 6 },
    strengthRow: stackTags
      ? { flexDirection: 'column', gap: 12, marginBottom: spacing.xl }
      : { flexDirection: 'row', gap: 12, marginBottom: spacing.xl, flexWrap: 'wrap' },
    tagLabel: { fontSize: minFontSize * scale, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, fontFamily: fonts.body },
    tagTitle: { fontWeight: '700', color: colors.navy, fontSize: (bodyFontSize + 1) * scale, marginBottom: 6, fontFamily: fonts.display },
    tagBody: { fontSize: bodyFontSize * scale, color: colors.textM, lineHeight: 22 * scale, marginBottom: 10, fontFamily: fonts.body },
    tagLinkBtn: { minHeight: touchTarget, justifyContent: 'center' },
    tagLink: { color: colors.tealText, fontWeight: '700', fontSize: bodyFontSize * scale, fontFamily: fonts.body },
    levelsIntro: { fontSize: bodyFontSize * scale, color: colors.textM, lineHeight: 23 * scale, marginBottom: 6, fontFamily: fonts.body },
    levelBlock: { paddingVertical: 14 },
    levelBlockBorder: { borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    levelValue: { fontSize: bodyFontSize * scale, fontWeight: '700', fontFamily: fonts.body, flexShrink: 0 },
    levelOf: { fontSize: minFontSize * scale, fontWeight: '600', color: colors.textM },
    levelDomain: { fontSize: minFontSize * scale, color: colors.textM, fontFamily: fonts.body, marginBottom: 6 },
    compareText: { fontSize: (minFontSize + 1) * scale, color: colors.navy, lineHeight: 21 * scale, fontFamily: fonts.body, marginTop: 4 },
    normsNote: { fontSize: minFontSize * scale, color: colors.textM, lineHeight: 20 * scale, fontFamily: fonts.body, marginTop: 10 },
    latestCogTitle: { fontWeight: '700', color: colors.navy, fontSize: bodyFontSize * scale, marginBottom: 2, fontFamily: fonts.body },
    latestCogDate: { fontSize: minFontSize * scale, color: colors.textM, fontFamily: fonts.body },
    latestCogValue: { fontSize: 28 * scale, fontWeight: '700', color: colors.tealText, fontFamily: fonts.display },
  });
}
