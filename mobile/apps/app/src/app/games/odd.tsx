import {
  BoundedGrid,
  Card,
  Icon,
  Illustration,
  PrimaryBtn,
  Screen,
  SecondaryBtn,
  StarRating,
  sessionFeedback,
  TimerBar,
  bodyFontSize,
  colors,
  fonts,
  minFontSize,
  radius,
  spacing,
  useTextScale,
  type IconName,
} from '@clive/design-system';
import { ODD_ILLUSTRATED, ODD_SETS, type OddItem, type OddSet } from '@clive/exercises';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ILLUSTRATIONS } from '../../lib/illustrations';
import { useExerciseTracker } from '../../lib/exerciseTracking';
import { LevelNote } from '../../lib/LevelBits';
import { usePlayer } from '../../lib/PlayerContext';
import { recordSession, useExerciseLevel, type LevelOutcome } from '../../lib/progress';

type Phase = 'intro' | 'play' | 'complete';
interface RoundResult {
  round: number;
  correct: boolean;
  timeUsed: number;
}

const TOTAL = 6;
/** Seconds per round by level (1–5). */
const ODD_TIME = [15, 12, 10, 8, 6];

export default function FindOddOneScreen() {
  const router = useRouter();
  const { authReady, authUser, player } = usePlayer();
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);

  const [phase, setPhase] = useState<Phase>('intro');
  const [round, setRound] = useState(1);
  const [current, setCurrent] = useState<OddSet | null>(null);
  const [grid, setGrid] = useState<OddItem[]>([]);
  const [t, setT] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [answered, setAnswered] = useState(false);
  const [wasCorrect, setWasCorrect] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionStart = useRef<number | null>(null);
  const { level: savedLevel, max: levelMax, ready: levelReady } = useExerciseLevel('odd');
  const [playLevel, setPlayLevel] = useState(1);
  const playLevelRef = useRef(1);
  const [setOffset, setSetOffset] = useState(0);
  const [outcome, setOutcome] = useState<LevelOutcome | null>(null);
  const tracker = useExerciseTracker('odd');
  const TIME = ODD_TIME[(phase === 'intro' ? savedLevel : playLevel) - 1] ?? ODD_TIME[0];

  const goBack = () => router.replace('/');

  function shuffleItems(items: OddItem[]): OddItem[] {
    return [...items].sort(() => Math.random() - 0.5);
  }

  function startRound(r: number) {
    let lvl = playLevel;
    let offset = setOffset;
    if (!sessionStart.current) {
      sessionStart.current = Date.now();
      lvl = savedLevel;
      offset = Math.floor(Math.random() * ODD_SETS.length);
      setPlayLevel(lvl);
      playLevelRef.current = lvl;
      setSetOffset(offset);
      tracker.start(playLevelRef.current);
    }
    const set = ODD_SETS[(r - 1 + offset) % ODD_SETS.length];
    setCurrent(set);
    setGrid(shuffleItems(set.items));
    setT(ODD_TIME[lvl - 1] ?? ODD_TIME[0]);
    setAnswered(false);
    setPhase('play');
  }

  useEffect(() => {
    if (phase !== 'play' || answered) return;
    timer.current = setInterval(() => {
      setT((prev) => {
        if (prev <= 1) {
          if (timer.current) clearInterval(timer.current);
          handleAnswer(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, answered]);

  function handleAnswer(item: OddItem | null) {
    if (timer.current) clearInterval(timer.current);
    if (!current) return;
    const correct = item === current.odd;
    setWasCorrect(correct);
    setAnswered(true);
    setResults((p) => [...p, { round, correct, timeUsed: TIME - t }]);
  }

  function next() {
    if (round >= TOTAL) {
      setPhase('complete');
      return;
    }
    setRound((r) => r + 1);
    startRound(round + 1);
  }

  const score = results.filter((r) => r.correct).length;

  useEffect(() => {
    if (phase === 'complete') {
      const duration = sessionStart.current ? Date.now() - sessionStart.current : null;
      setOutcome(recordSession('odd', playLevelRef.current, score, TOTAL, duration));
      tracker.complete(playLevelRef.current, (score / TOTAL) * 100, duration);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Progress for exercise_abandoned (the tracker reports it if the screen is left early).
  useEffect(() => {
    tracker.setProgress((results.length / TOTAL) * 100);
  }, [results.length, tracker]);

  function playAgain() {
    tracker.markPlayAgain();
    setRound(1);
    setResults([]);
    setOutcome(null);
    sessionStart.current = null;
    setPhase('intro');
  }

  if (!authReady) return null;
  if (!authUser) return <Redirect href="/register" />;
  if (!player) return <Redirect href="/onboarding" />;

  if (phase === 'intro') {
    return (
      <Screen player={player} title="Find the Odd One" subtitle="Attention & Speed" onBack={goBack} headerColor={colors.mint} footer={<PrimaryBtn color={colors.goldBtn} icon={<Ionicons name="play" size={18} color="#fff" />} disabled={!levelReady} onPress={() => startRound(1)}>Start</PrimaryBtn>}>
        <Card accent={colors.mint}>
          <View style={styles.introPad}>
            <View style={[styles.introIconCircle, { backgroundColor: `${colors.mint}1A` }]}>
              <Icon name="flashlight" size={40} color={colors.mint} />
            </View>
            <Text style={styles.introTitle}>Find the Odd One</Text>
            <View style={[styles.domainPill, { backgroundColor: colors.mintL }]}>
              <Text style={[styles.domainPillText, { color: colors.goldText }]}>Attention & Speed</Text>
            </View>
            <Text style={styles.introBody}>One item in the grid is different. Tap it as soon as you spot it.</Text>

            <View style={styles.howToBox}>
              {['Look at every item in the grid', 'Tap the one that is different'].map((text, i) => (
                <View key={text} style={styles.howToRow}>
                  <View style={[styles.howToBadge, { backgroundColor: colors.mintL }]}>
                    <Text style={[styles.howToBadgeText, { color: colors.goldText }]}>{i + 1}</Text>
                  </View>
                  <Text style={styles.howToText}>{text}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.levelRow, { backgroundColor: colors.mintL }]}>
              <Text style={[styles.levelRowLabel, { color: colors.goldText }]}>Level {savedLevel} of {levelMax}</Text>
              <Text style={styles.levelRowValue}>{TOTAL} rounds · {TIME}s each</Text>
            </View>

          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'play' && current) {
    return (
      <Screen
        player={player}
        title={`Round ${round}/${TOTAL}`}
        onBack={goBack}
        headerColor={colors.mint}
        footer={
          answered ? (
            <PrimaryBtn color={colors.goldBtn} icon={<Ionicons name="arrow-forward" size={18} color="#fff" />} onPress={next}>
              {round >= TOTAL ? 'See results' : `Round ${round + 1}`}
            </PrimaryBtn>
          ) : undefined
        }
      >
        <Card>
          <View style={styles.pad}>
            <View style={{ marginBottom: spacing.lg }}>
              <TimerBar fraction={t / TIME} label={`${t} seconds`} />
            </View>

            {/* Feedback takes the hint's place above the grid, so it is always visible (it used to sit under the grid, behind the footer). */}
            {answered ? (
              <View
                accessibilityRole="alert"
                style={[styles.feedbackBox, { backgroundColor: wasCorrect ? colors.successL : colors.errorL, borderColor: wasCorrect ? colors.success : colors.error }]}
              >
                <View style={[styles.feedbackBadge, { backgroundColor: wasCorrect ? colors.success : colors.error }]}>
                  <Ionicons name={wasCorrect ? 'checkmark' : 'close'} size={20} color="#fff" />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <Text style={[styles.feedbackTitle, { color: wasCorrect ? colors.tealText : colors.errorText }]}>
                    {wasCorrect ? `Found it in ${results[results.length - 1]?.timeUsed ?? 0}s` : 'Not quite'}
                  </Text>
                  {!wasCorrect ? <Text style={styles.feedbackDetail}>{current.hint}</Text> : null}
                </View>
              </View>
            ) : (
              <View style={[styles.hintBox, { backgroundColor: colors.mintL }]}>
                <Text style={[styles.hintText, { color: colors.goldText }]}>Tap the item that is different from all others</Text>
              </View>
            )}

            <View style={{ marginBottom: spacing.lg }}>
              <BoundedGrid cols={3} rows={3} maxVh={46} accessibilityLabel="Find the odd item">
                {grid.map((item, i) => {
                  const isOdd = item === current.odd;
                  const bg = answered ? (isOdd ? (wasCorrect ? colors.successL : colors.errorL) : '#fff') : '#fff';
                  const border = answered && isOdd ? (wasCorrect ? colors.success : colors.error) : colors.border;
                  return (
                    <Pressable
                      key={i}
                      accessibilityRole="button"
                      accessibilityLabel={`Item ${i + 1}`}
                      disabled={answered}
                      onPress={() => handleAnswer(item)}
                      style={[styles.gridCell, { backgroundColor: bg, borderColor: border }]}
                    >
                      {ODD_ILLUSTRATED.has(item.icon) ? (
                        <Illustration source={ILLUSTRATIONS[item.icon]} size={64} />
                      ) : (
                        <Icon name={item.icon as IconName} color={item.color} size={Math.round(64 * (item.scale ?? 1))} />
                      )}
                    </Pressable>
                  );
                })}
              </BoundedGrid>
            </View>

          </View>
        </Card>
      </Screen>
    );
  }

  // complete
  const pctScore = Math.round((score / TOTAL) * 100);
  const correctResults = results.filter((r) => r.correct);
  const avgT = correctResults.length ? Math.round(correctResults.reduce((a, b) => a + b.timeUsed, 0) / correctResults.length) : 0;
  const fb = sessionFeedback(pctScore, player.name);
  return (
    <Screen
      player={player}
      title="Session Complete"
      onBack={goBack}
      headerColor={colors.mint}
      footer={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <SecondaryBtn style={{ flex: 1 }} icon={<Ionicons name="refresh" size={18} color={colors.navy} />} onPress={playAgain}>
            Play again
          </SecondaryBtn>
          <PrimaryBtn style={{ flex: 1 }} color={colors.navy} icon={<Ionicons name="home" size={18} color="#fff" />} onPress={goBack}>
            Dashboard
          </PrimaryBtn>
        </View>
      }
    >
      <Card>
        <View style={styles.pad}>
          <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
            <View style={{ marginBottom: 8 }}>
              <StarRating stars={fb.stars} />
            </View>
            <Text style={styles.completeTitle}>{fb.headline}</Text>
            <Text style={styles.completeNote}>{fb.note}</Text>
          </View>
          <View style={styles.statsRow}>
            {[
              ['Correct', `${score}/${TOTAL}`, colors.navy],
              ['Accuracy', `${pctScore}%`, colors.goldText],
              ['Avg time', avgT ? `${avgT}s` : '—', colors.navy],
            ].map(([l, v, c]) => (
              <View key={l} style={styles.statBox}>
                <Text style={[styles.statValue, { color: c }]}>{v}</Text>
                <Text style={styles.statLabel}>{l}</Text>
              </View>
            ))}
          </View>
          <LevelNote outcome={outcome} accent={colors.goldText} tint={colors.mintL} />
          <View style={[styles.trainedBox, { backgroundColor: colors.mintL, borderColor: `${colors.mint}44` }]}>
            <Text style={styles.trainedText}>
              <Text style={{ fontWeight: '700', color: colors.goldText }}>What you trained: </Text>
              Selective attention and processing speed — used for reading, driving, and following conversations.
            </Text>
          </View>
        </View>
      </Card>
    </Screen>
  );
}

function makeStyles(scale: number) {
  return StyleSheet.create({
    pad: { padding: spacing.lg },
    introPad: { padding: 24, alignItems: 'center' },
    introIconCircle: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
    introTitle: { fontFamily: fonts.display, fontWeight: '800', fontSize: 26 * scale, color: colors.navy, textAlign: 'center', marginBottom: 10 },
    domainPill: { borderRadius: radius.full, paddingHorizontal: 18, paddingVertical: 6, marginBottom: 18 },
    domainPillText: { fontWeight: '700', fontSize: minFontSize * scale, letterSpacing: 1, textTransform: 'uppercase', textAlign: 'center' },
    introBody: { fontSize: (bodyFontSize + 1) * scale, color: colors.textM, lineHeight: 26 * scale, textAlign: 'center', marginBottom: spacing.lg, fontFamily: fonts.body },
    howToBox: { width: '100%', backgroundColor: colors.bg, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.xl },
    howToRow: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 12 },
    howToBadge: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    howToBadgeText: { fontSize: 18 * scale, fontWeight: '700', fontFamily: fonts.display },
    howToText: { fontSize: bodyFontSize * scale, color: colors.textM, fontWeight: '600', flex: 1, fontFamily: fonts.body },
    levelRow: { width: '100%', borderRadius: radius.sm, paddingHorizontal: 16, paddingVertical: 12, marginBottom: spacing.xl, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
    levelRowLabel: { fontWeight: '600', fontSize: bodyFontSize * scale, fontFamily: fonts.body },
    levelRowValue: { fontWeight: '700', color: colors.navy, fontSize: (bodyFontSize + 1) * scale, fontFamily: fonts.body },
    footnote: { textAlign: 'center', fontSize: minFontSize * scale, color: colors.textM, marginTop: 14, fontFamily: fonts.body },
    hintBox: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, marginBottom: spacing.lg, alignItems: 'center' },
    hintText: { fontSize: bodyFontSize * scale, fontWeight: '700', textAlign: 'center', fontFamily: fonts.body },
    gridCell: { flex: 1, borderWidth: 3, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    feedbackBox: { borderWidth: 2, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: spacing.lg },
    feedbackBadge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', },
    feedbackTitle: { fontSize: (bodyFontSize + 1) * scale, fontWeight: '700', fontFamily: fonts.body },
    feedbackDetail: { fontSize: (minFontSize + 1) * scale, color: colors.textM, marginTop: 2, fontFamily: fonts.body },
    completeNote: { fontSize: bodyFontSize * scale, color: colors.textM, textAlign: 'center', lineHeight: 24 * scale, fontFamily: fonts.body },
    completeTitle: { fontFamily: fonts.display, fontWeight: '800', fontSize: 24 * scale, color: colors.navy, marginBottom: 6, textAlign: 'center' },
    statsRow: scale > 1.1
      ? { flexDirection: 'column', gap: 8, marginBottom: spacing.xl }
      : { flexDirection: 'row', gap: 12, justifyContent: 'center', marginBottom: spacing.xl },
    statBox: scale > 1.1
      ? { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.bg, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 16 }
      : { flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
    statValue: { fontSize: 26 * scale, fontWeight: '800', fontFamily: fonts.display },
    statLabel: { fontSize: (minFontSize + 1) * scale, color: colors.textM, marginTop: scale > 1.1 ? 0 : 2, fontWeight: '600', fontFamily: fonts.body },
    trainedBox: { borderRadius: radius.md, padding: spacing.lg, borderWidth: 1 },
    trainedText: { fontSize: bodyFontSize * scale, color: colors.textM, lineHeight: 24 * scale, fontFamily: fonts.body },
  });
}
