import {
  Card,
  Icon,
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
} from '@clive/design-system';
import { STORIES } from '@clive/exercises';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LevelNote } from '../../lib/LevelBits';
import { useExerciseTracker } from '../../lib/exerciseTracking';
import { usePlayer } from '../../lib/PlayerContext';
import { recordSession, useExerciseLevel, type LevelOutcome } from '../../lib/progress';

type Phase = 'intro' | 'read' | 'quiz' | 'complete';
/** Reading time in seconds by level (1–4). */
const READ_TIME = [35, 30, 25, 20];

export default function StoryRecallScreen() {
  const router = useRouter();
  const { authReady, authUser, player } = usePlayer();
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);

  const [phase, setPhase] = useState<Phase>('intro');
  const [storyIdx, setStoryIdx] = useState(() => Math.floor(Math.random() * STORIES.length));
  const { level: savedLevel, max: levelMax, ready: levelReady } = useExerciseLevel('yesterday');
  const [playLevel, setPlayLevel] = useState(1);
  const playLevelRef = useRef(1);
  const [outcome, setOutcome] = useState<LevelOutcome | null>(null);
  const tracker = useExerciseTracker('yesterday');
  const READ_SECONDS = READ_TIME[(phase === 'intro' ? savedLevel : playLevel) - 1] ?? READ_TIME[0];
  const [readT, setReadT] = useState(READ_TIME[0]);
  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState<{ qi: number; chosen: number; correct: boolean }[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionStart = useRef<number | null>(null);
  const S = STORIES[storyIdx];

  const goBack = () => router.replace('/');

  useEffect(() => {
    if (phase !== 'read') return;
    timer.current = setInterval(() => {
      setReadT((t) => {
        if (t <= 1) {
          if (timer.current) clearInterval(timer.current);
          setPhase('quiz');
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [phase]);

  function answer(idx: number) {
    if (chosen !== null) return;
    setChosen(idx);
    const correct = idx === S.qs[qi].c;
    setAnswers((p) => [...p, { qi, chosen: idx, correct }]);
    // No auto-advance: the user sees clear feedback and moves on with "Next question".
  }

  function nextQuestion() {
    if (qi + 1 >= S.qs.length) {
      setPhase('complete');
    } else {
      setQi((i) => i + 1);
      setChosen(null);
    }
  }

  const score = answers.filter((a) => a.correct).length;

  useEffect(() => {
    if (phase === 'complete') {
      const duration = sessionStart.current ? Date.now() - sessionStart.current : null;
      setOutcome(recordSession('yesterday', playLevelRef.current, score, S.qs.length, duration));
      tracker.complete(playLevelRef.current, (score / S.qs.length) * 100, duration);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Progress for exercise_abandoned (the tracker reports it if the screen is left early).
  useEffect(() => {
    tracker.setProgress((answers.length / S.qs.length) * 100);
  }, [answers.length, S.qs.length, tracker]);

  function start() {
    sessionStart.current = Date.now();
    setPlayLevel(savedLevel);
    playLevelRef.current = savedLevel;
    setReadT(READ_TIME[savedLevel - 1] ?? READ_TIME[0]);
    tracker.start(playLevelRef.current);
    setPhase('read');
  }

  function playAgain() {
    tracker.markPlayAgain();
    setQi(0);
    setAnswers([]);
    setChosen(null);
    setOutcome(null);
    sessionStart.current = null;
    // A different story next time (the old code replayed the same one).
    setStoryIdx((i) => (STORIES.length > 1 ? (i + 1 + Math.floor(Math.random() * (STORIES.length - 1))) % STORIES.length : i));
    setPhase('intro');
  }

  if (!authReady) return null;
  if (!authUser) return <Redirect href="/register" />;
  if (!player) return <Redirect href="/onboarding" />;

  if (phase === 'intro') {
    return (
      <Screen player={player} title="Story & Recall" subtitle="Episodic Memory" onBack={goBack} headerColor={colors.teal} footer={<PrimaryBtn color={colors.tealBtn} icon={<Ionicons name="arrow-forward" size={18} color="#fff" />} disabled={!levelReady} onPress={start}>Start reading</PrimaryBtn>}>
        <Card accent={colors.teal}>
          <View style={styles.introPad}>
            <View style={[styles.introIconCircle, { backgroundColor: `${colors.teal}1A` }]}>
              <Icon name="notebook" size={40} color={colors.teal} />
            </View>
            <Text style={styles.introTitle}>Story & Recall</Text>
            <View style={[styles.domainPill, { backgroundColor: colors.tealL }]}>
              <Text style={[styles.domainPillText, { color: colors.tealText }]}>Episodic Memory</Text>
            </View>
            <Text style={styles.introBody}>Read a short story, then answer questions from memory.</Text>

            <View style={styles.howToBox}>
              {['Read the story carefully', `It disappears after ${READ_SECONDS} seconds`, 'Answer questions from memory'].map((text, i) => (
                <View key={text} style={styles.howToRow}>
                  <View style={[styles.howToBadge, { backgroundColor: colors.tealL }]}>
                    <Text style={[styles.howToBadgeText, { color: colors.tealText }]}>{i + 1}</Text>
                  </View>
                  <Text style={styles.howToText}>{text}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.levelRow, { backgroundColor: colors.tealL }]}>
              <Text style={[styles.levelRowLabel, { color: colors.tealText }]}>Level {savedLevel} of {levelMax}</Text>
              <Text style={styles.levelRowValue}>{S.qs.length} questions · {READ_SECONDS}s to read</Text>
            </View>

          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'read') {
    return (
      <Screen
        player={player}
        title="Read carefully"
        onBack={goBack}
        headerColor={colors.teal}
        footer={
          <PrimaryBtn
            color={colors.tealBtn}
            icon={<Ionicons name="checkmark" size={18} color="#fff" />}
            onPress={() => {
              if (timer.current) clearInterval(timer.current);
              setPhase('quiz');
            }}
          >
            I'm ready — start questions
          </PrimaryBtn>
        }
      >
        <Card>
          <View style={styles.pad}>
            <View style={{ marginBottom: spacing.lg }}>
              <TimerBar fraction={readT / READ_SECONDS} label={`${readT} seconds`} />
            </View>
            <View style={styles.storyBox}>
              <Text style={styles.storyText}>{S.story}</Text>
            </View>
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'quiz') {
    const q = S.qs[qi];
    return (
      <Screen
        player={player}
        title={`Question ${qi + 1} of ${S.qs.length}`}
        onBack={goBack}
        headerColor={colors.teal}
        scrollToEndKey={chosen !== null ? `q${qi}` : null}
        footer={
          chosen !== null ? (
            <PrimaryBtn color={colors.tealBtn} icon={<Ionicons name="arrow-forward" size={18} color="#fff" />} onPress={nextQuestion}>
              {qi + 1 >= S.qs.length ? 'See results' : 'Next question'}
            </PrimaryBtn>
          ) : undefined
        }
      >
        <Card>
          <View style={styles.pad}>
            <View style={styles.dotsRow}>
              {S.qs.map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    { backgroundColor: i < answers.length ? (answers[i].correct ? colors.success : colors.error) : i === qi ? colors.teal : '#DDE8EE' },
                  ]}
                />
              ))}
            </View>

            <Text style={styles.question}>{q.q}</Text>

            <View style={{ gap: 12 }}>
              {q.opts.map((opt, i) => {
                const isChosen = chosen === i;
                const isCorrect = i === q.c;
                const bg = chosen !== null ? (isCorrect ? colors.successL : isChosen ? colors.errorL : '#fff') : '#fff';
                const border = chosen !== null ? (isCorrect ? colors.success : isChosen ? colors.error : colors.border) : colors.border;
                return (
                  <Pressable
                    key={i}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isChosen }}
                    disabled={chosen !== null}
                    onPress={() => answer(i)}
                    style={[styles.optionBtn, { backgroundColor: bg, borderColor: border }]}
                  >
                    <Text style={styles.optionText}>{opt}</Text>
                    {chosen !== null && isCorrect ? (
                      <View style={[styles.optionBadge, { backgroundColor: colors.success }]}>
                        <Ionicons name="checkmark" size={15} color="#fff" />
                      </View>
                    ) : null}
                    {chosen !== null && isChosen && !isCorrect ? (
                      <View style={[styles.optionBadge, { backgroundColor: colors.error }]}>
                        <Ionicons name="close" size={15} color="#fff" />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            {chosen !== null ? (
              <View
                accessibilityRole="alert"
                style={[
                  styles.qFeedback,
                  { backgroundColor: chosen === q.c ? colors.successL : colors.errorL, borderColor: chosen === q.c ? colors.success : colors.error },
                ]}
              >
                <Text style={[styles.qFeedbackTitle, { color: chosen === q.c ? colors.tealText : colors.errorText }]}>
                  {chosen === q.c ? 'Correct!' : 'Not quite'}
                </Text>
                {chosen !== q.c ? <Text style={styles.qFeedbackText}>The answer was: {q.opts[q.c]}</Text> : null}
              </View>
            ) : null}
          </View>
        </Card>
      </Screen>
    );
  }

  // complete
  const pctScore = Math.round((score / S.qs.length) * 100);
  const fb = sessionFeedback(pctScore, player.name);
  return (
    <Screen
      player={player}
      title="Session Complete"
      onBack={goBack}
      headerColor={colors.teal}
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
              ['Correct', `${score}/${S.qs.length}`, colors.navy],
              ['Score', `${pctScore}%`, colors.tealText],
            ].map(([l, v, c]) => (
              <View key={l} style={styles.statBox}>
                <Text style={[styles.statValue, { color: c }]}>{v}</Text>
                <Text style={styles.statLabel}>{l}</Text>
              </View>
            ))}
          </View>
          <LevelNote outcome={outcome} />
          <View style={[styles.trainedBox, { backgroundColor: colors.tealL, borderColor: `${colors.teal}44` }]}>
            <Text style={styles.trainedText}>
              <Text style={{ fontWeight: '700', color: colors.tealText }}>What you trained: </Text>
              Episodic memory — retaining details from everyday events, essential for conversations and daily planning.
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
    storyBox: { backgroundColor: colors.bg, borderRadius: 16, padding: 20, fontSize: 19 * scale, marginBottom: spacing.lg, borderWidth: 2, borderColor: colors.border },
    storyText: { fontSize: 19 * scale, lineHeight: 32 * scale, color: colors.text, fontFamily: fonts.body },
    dotsRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.xl },
    dot: { flex: 1, height: 8, borderRadius: 4 },
    question: { fontFamily: fonts.display, fontWeight: '800', fontSize: 22 * scale, color: colors.navy, marginBottom: spacing.xl, lineHeight: 30 * scale },
    optionBtn: { minHeight: 60, paddingHorizontal: 18, paddingVertical: 14, borderWidth: 2.5, borderRadius: radius.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    optionText: { fontSize: (bodyFontSize + 1) * scale, fontWeight: '600', color: colors.text, fontFamily: fonts.body, flex: 1 },
    optionBadge: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
    qFeedback: { marginTop: spacing.lg, borderWidth: 2, borderRadius: radius.md, padding: spacing.lg, alignItems: 'center' },
    qFeedbackTitle: { fontSize: (bodyFontSize + 2) * scale, fontWeight: '700', fontFamily: fonts.bodyBold },
    qFeedbackText: { fontSize: bodyFontSize * scale, color: colors.text, marginTop: 4, textAlign: 'center', fontFamily: fonts.body },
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
