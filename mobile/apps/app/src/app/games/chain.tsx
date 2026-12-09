import {
  Card,
  Icon,
  Numpad,
  PrimaryBtn,
  Screen,
  SecondaryBtn,
  StarRating,
  sessionFeedback,
  bodyFontSize,
  colors,
  fonts,
  minFontSize,
  radius,
  spacing,
  useTextScale,
} from '@clive/design-system';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useRef, useState, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { LevelNote } from '../../lib/LevelBits';
import { useExerciseTracker } from '../../lib/exerciseTracking';
import { usePlayer } from '../../lib/PlayerContext';
import { recordSession, useExerciseLevel, type LevelOutcome } from '../../lib/progress';

type Phase = 'intro' | 'show' | 'recall' | 'complete';
interface RoundResult {
  round: number;
  seq: number[];
  input: number[];
  correct: boolean;
}

const TOTAL = 6;
/** Digits in round r. Level 1 = the original 2,2,3,4,4,5; each level adds one digit to every round. */
function seqLen(r: number, level: number) {
  return level + 1 + Math.floor((r - 1) * 0.6);
}

export default function NumberChainScreen() {
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);
  const router = useRouter();
  const { authReady, authUser, player } = usePlayer();
  const [phase, setPhase] = useState<Phase>('intro');
  const [round, setRound] = useState(1);
  const [seq, setSeq] = useState<number[]>([]);
  const [showIdx, setShowIdx] = useState(0);
  const [input, setInput] = useState<number[]>([]);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const sessionStart = useRef<number | null>(null);
  const { level: savedLevel, max: levelMax, ready: levelReady } = useExerciseLevel('chain');
  const playLevelRef = useRef(1);
  const [outcome, setOutcome] = useState<LevelOutcome | null>(null);
  const tracker = useExerciseTracker('chain');

  const goBack = () => router.replace('/');

  function startRound(r: number) {
    if (!sessionStart.current) {
      sessionStart.current = Date.now();
      playLevelRef.current = savedLevel;
      tracker.start(savedLevel);
    }
    const l = seqLen(r, playLevelRef.current);
    const s = Array.from({ length: l }, () => Math.floor(Math.random() * 9) + 1);
    setSeq(s);
    setShowIdx(0);
    setInput([]);
    setFeedback(null);
    setPhase('show');
  }

  useEffect(() => {
    if (phase !== 'show') return;
    if (showIdx >= seq.length) {
      const ti = setTimeout(() => setPhase('recall'), 700);
      return () => clearTimeout(ti);
    }
    const ti = setTimeout(() => setShowIdx((i) => i + 1), 950);
    return () => clearTimeout(ti);
  }, [phase, showIdx, seq.length]);

  function tap(n: number) {
    if (input.length >= seq.length || feedback) return;
    const ni = [...input, n];
    setInput(ni);
    if (ni.length === seq.length) {
      const rev = [...seq].reverse();
      const correct = ni.every((v, i) => v === rev[i]);
      setFeedback(correct ? 'correct' : 'wrong');
      setResults((p) => [...p, { round, seq: [...seq], input: ni, correct }]);
      setTimeout(() => {
        if (round >= TOTAL) {
          setPhase('complete');
        } else {
          setRound((r) => r + 1);
          startRound(round + 1);
        }
      }, 1400);
    }
  }

  const score = results.filter((r) => r.correct).length;

  useEffect(() => {
    if (phase === 'complete') {
      const duration = sessionStart.current ? Date.now() - sessionStart.current : null;
      setOutcome(recordSession('chain', playLevelRef.current, score, TOTAL, duration));
      tracker.complete(playLevelRef.current, (score / TOTAL) * 100, duration);
    }
  }, [phase]);

  // Progress for exercise_abandoned (the tracker reports it if the screen is left early).
  useEffect(() => {
    tracker.setProgress((results.length / TOTAL) * 100);
  }, [results.length, tracker]);

  function playAgain() {
    tracker.markPlayAgain();
    setOutcome(null);
    sessionStart.current = null;
    setRound(1);
    setResults([]);
    setInput([]);
    setFeedback(null);
    setPhase('intro');
  }

  // Session guard (same rule as the main menu): while the session/profile check
  // runs show nothing; no session -> registration; session without profile ->
  // onboarding. Previously this was `if (!player) return null`, which left the
  // screen permanently blank for users without a session.
  if (!authReady) return null;
  if (!authUser) return <Redirect href="/register" />;
  if (!player) return <Redirect href="/onboarding" />;

  if (phase === 'intro') {
    return (
      <Screen player={player} title="Number Chain" subtitle="Working Memory" onBack={goBack} headerColor={colors.mint} footer={<PrimaryBtn color={colors.goldBtn} icon={<Ionicons name="play" size={18} color="#fff" />} disabled={!levelReady} onPress={() => startRound(1)}>Start</PrimaryBtn>}>
        <Card accent={colors.mint}>
          <View style={styles.introPad}>
            <View style={[styles.introIconCircle, { backgroundColor: `${colors.mint}1A` }]}>
              <Icon name="numbers" size={40} color={colors.mint} />
            </View>
            <Text style={styles.introTitle}>Number Chain</Text>
            <View style={[styles.domainPill, { backgroundColor: colors.mintL }]}>
              <Text style={[styles.domainPillText, { color: colors.goldText }]}>Working Memory + Processing Speed</Text>
            </View>
            <Text style={styles.introBody}>
              Digits will flash one at a time. Remember them in order, then type them back in <Text style={{ fontWeight: '700' }}>reverse order</Text>.
            </Text>

            <View style={styles.howToBox}>
              {['Digits appear one at a time on screen', 'Enter them in reverse order', 'Sequences get longer each round'].map((text, i) => (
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
              <Text style={styles.levelRowValue}>
                {seqLen(1, savedLevel)}–{seqLen(TOTAL, savedLevel)} digits
              </Text>
            </View>
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'show') {
    return (
      <Screen player={player} title={`Round ${round}/${TOTAL}`} subtitle="Watch" onBack={goBack} headerColor={colors.mint}>
        <Card>
          <View style={[styles.pad, { alignItems: 'center' }]}>
            <Text style={styles.watchHint}>
              Watch the numbers — you will type them in <Text style={{ color: colors.goldText, fontWeight: '700' }}>reverse order</Text>
            </Text>
            <View style={styles.digitStage}>
              {showIdx < seq.length ? (
                <View style={styles.digitBox}>
                  <Text style={styles.digitBoxText}>{seq[showIdx]}</Text>
                </View>
              ) : (
                <Text style={{ fontSize: 28 * scale, color: colors.goldText, fontWeight: '700' }}>Get ready...</Text>
              )}
            </View>
            <View style={styles.dotsRow}>
              {seq.map((_, i) => (
                <View key={i} style={[styles.dot, { backgroundColor: i < showIdx ? colors.mint : '#DDE8EE' }]} />
              ))}
            </View>
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'recall') {
    return (
      <Screen player={player} title={`Round ${round}/${TOTAL}`} subtitle="Your turn" onBack={goBack} headerColor={colors.mint}>
        <Card>
          <View style={styles.pad}>
            <Text style={styles.recallHint}>
              Type the {seq.length} digits in <Text style={{ color: colors.goldText }}>reverse order</Text>
            </Text>

            <View style={styles.answerRow}>
              {Array.from({ length: seq.length }).map((_, i) => (
                <View
                  key={i}
                  accessibilityLabel={`Position ${i + 1}: ${input[i] !== undefined ? input[i] : 'empty'}`}
                  style={[styles.answerBox, { borderColor: input[i] !== undefined ? colors.mint : colors.border, backgroundColor: input[i] !== undefined ? colors.mintL : '#fff' }]}
                >
                  <Text style={styles.answerBoxText}>{input[i] !== undefined ? input[i] : ''}</Text>
                </View>
              ))}
            </View>

            {feedback ? (
              <View
                accessibilityRole="alert"
                style={[
                  styles.feedbackBox,
                  { backgroundColor: feedback === 'correct' ? colors.successL : colors.errorL, borderColor: feedback === 'correct' ? colors.success : colors.error },
                ]}
              >
                <View style={[styles.feedbackBadge, { backgroundColor: feedback === 'correct' ? colors.success : colors.error }]}>
                  <Ionicons name={feedback === 'correct' ? 'checkmark' : 'close'} size={20} color="#fff" />
                </View>
                <Text style={[styles.feedbackTitle, { color: feedback === 'correct' ? colors.tealText : colors.errorText }]}>
                  {feedback === 'correct' ? 'Correct' : 'Not quite'}
                </Text>
                <Text style={styles.feedbackDetail}>
                  Sequence: {seq.join(' ')} → Reverse: {[...seq].reverse().join(' ')}
                </Text>
              </View>
            ) : (
              <Numpad tint={colors.mintL} onDigit={tap} onDelete={() => setInput((p) => p.slice(0, -1))} />
            )}
          </View>
        </Card>
      </Screen>
    );
  }

  // complete
  const pct = Math.round((score / TOTAL) * 100);
  const fb = sessionFeedback(pct, player.name);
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
              ['Accuracy', `${pct}%`, colors.goldText],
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
              Working memory and processing speed — essential for mental arithmetic, following multi-step instructions, and holding information in mind while doing tasks.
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
  introIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  introTitle: {
    fontFamily: fonts.display,
    fontWeight: '800',
    fontSize: (26) * scale,
    color: colors.navy,
    textAlign: 'center',
    marginBottom: 10,
  },
  domainPill: {
    borderRadius: radius.full,
    paddingHorizontal: 18,
    paddingVertical: 6,
    marginBottom: 18,
  },
  domainPillText: {
    fontWeight: '700',
    fontSize: (minFontSize) * scale,
    letterSpacing: 1,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  introBody: {
    fontSize: (bodyFontSize + 1) * scale,
    color: colors.textM,
    lineHeight: (26) * scale,
    textAlign: 'center',
    marginBottom: spacing.lg,
    fontFamily: fonts.body,
  },
  levelRow: { width: '100%', borderRadius: radius.sm, paddingHorizontal: 16, paddingVertical: 12, marginTop: spacing.lg, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  levelRowLabel: { fontWeight: '600', fontSize: bodyFontSize * scale, fontFamily: fonts.body },
  levelRowValue: { fontWeight: '700', color: colors.navy, fontSize: (bodyFontSize + 1) * scale, fontFamily: fonts.body },
  howToBox: {
    width: '100%',
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  howToRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  howToBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  howToBadgeText: { fontSize: (18) * scale, fontWeight: '700', fontFamily: fonts.display },
  howToText: { fontSize: (bodyFontSize) * scale, color: colors.textM, fontWeight: '600', flex: 1, fontFamily: fonts.body },
  footnote: {
    textAlign: 'center',
    fontSize: (minFontSize) * scale,
    color: colors.textM,
    marginTop: 14,
    fontFamily: fonts.body,
  },
  watchHint: {
    fontSize: (bodyFontSize + 1) * scale,
    color: colors.textM,
    marginBottom: 22,
    fontWeight: '600',
    textAlign: 'center',
    fontFamily: fonts.body,
  },
  digitStage: {
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  digitBox: {
    width: 120,
    height: 120,
    borderRadius: 24,
    backgroundColor: colors.mintL,
    borderWidth: 4,
    borderColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitBoxText: {
    fontSize: (64) * scale,
    fontWeight: '800',
    color: colors.navy,
    fontFamily: fonts.display,
  },
  dotsRow: { flexDirection: 'row', gap: 10, justifyContent: 'center' },
  dot: { width: 16, height: 16, borderRadius: 8 },
  recallHint: {
    textAlign: 'center',
    fontSize: (bodyFontSize + 1) * scale,
    fontWeight: '700',
    color: colors.navy,
    marginBottom: 16,
    fontFamily: fonts.body,
  },
  // One row always: boxes shrink (max 54dp) so 5 digits fit at 360dp and at Extra large text.
  answerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 22,
  },
  answerBox: {
    flex: 1,
    maxWidth: 54,
    height: 54,
    borderRadius: 12,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  answerBoxText: {
    fontSize: (26) * scale,
    fontWeight: '800',
    color: colors.navy,
    fontFamily: fonts.display,
  },
  feedbackBox: {
    borderWidth: 2,
    borderRadius: radius.md,
    padding: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  feedbackBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  feedbackTitle: { fontSize: (bodyFontSize + 1) * scale, fontWeight: '700', fontFamily: fonts.body },
  feedbackDetail: { fontSize: (minFontSize + 1) * scale, color: colors.textM, marginTop: 4, fontFamily: fonts.body },
  completeTitle: {
    fontFamily: fonts.display,
    fontWeight: '800',
    fontSize: (24) * scale,
    color: colors.navy,
    marginBottom: 6,
    textAlign: 'center',
  },
  completeNote: {
    fontSize: (bodyFontSize) * scale,
    color: colors.textM,
    textAlign: 'center',
    lineHeight: 24 * scale,
    fontFamily: fonts.body,
  },
  statsRow: scale > 1.1
      ? { flexDirection: 'column', gap: 8, marginBottom: spacing.xl }
      : { flexDirection: 'row', gap: 12, justifyContent: 'center', marginBottom: spacing.xl },
  statBox: scale > 1.1
      ? { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.bg, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 16 }
      : { flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center' },
  statValue: { fontSize: (26) * scale, fontWeight: '800', fontFamily: fonts.display },
  statLabel: { fontSize: (minFontSize + 1) * scale, color: colors.textM, marginTop: scale > 1.1 ? 0 : 2, fontWeight: '600', fontFamily: fonts.body },
  trainedBox: {
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
  },
  trainedText: {
    fontSize: (bodyFontSize) * scale,
    color: colors.textM,
    lineHeight: (24) * scale,
    fontFamily: fonts.body,
  },
});
}

