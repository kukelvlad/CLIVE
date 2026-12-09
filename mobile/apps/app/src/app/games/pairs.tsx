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
  bodyFontSize,
  colors,
  fonts,
  minFontSize,
  radius,
  spacing,
  useTextScale,
} from '@clive/design-system';
import { PAIR_POOL, shuffle, type PairCard } from '@clive/exercises';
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
interface DeckCard extends PairCard {
  uid: string;
}

/** Board per level: pairs, grid shape and picture size. */
const PAIR_LEVELS = [
  { pairs: 6, cols: 3, rows: 4, icon: 64 },
  { pairs: 8, cols: 4, rows: 4, icon: 50 },
  { pairs: 10, cols: 4, rows: 5, icon: 44 },
];

/** Score for levelling: full marks within 2 moves per pair, then it falls off (e.g. 6 pairs: 12 moves = 100%, 24 = 50%). */
function pairsScore(pairs: number, moves: number) {
  return Math.max(0, Math.min(pairs, Math.round((pairs * 2 * pairs) / Math.max(moves, 1))));
}

export default function MatchingPairsScreen() {
  const router = useRouter();
  const { authReady, authUser, player } = usePlayer();
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);

  const [phase, setPhase] = useState<Phase>('intro');
  const [cards, setCards] = useState<DeckCard[]>([]);
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [blocked, setBlocked] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [startT, setStartT] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const { level: savedLevel, max: levelMax, ready: levelReady } = useExerciseLevel('pairs');
  const [playLevel, setPlayLevel] = useState(1);
  const playLevelRef = useRef(1);
  const [outcome, setOutcome] = useState<LevelOutcome | null>(null);
  const tracker = useExerciseTracker('pairs');
  const board = PAIR_LEVELS[(phase === 'intro' ? savedLevel : playLevel) - 1] ?? PAIR_LEVELS[0];
  const PAIRS = board.pairs;

  const goBack = () => router.replace('/');

  function start() {
    const lvl = savedLevel;
    setPlayLevel(lvl);
    playLevelRef.current = lvl;
    setOutcome(null);
    const chosen = shuffle(PAIR_POOL).slice(0, (PAIR_LEVELS[lvl - 1] ?? PAIR_LEVELS[0]).pairs);
    const deck = shuffle([
      ...chosen.map((c) => ({ ...c, uid: `${c.id}_a` })),
      ...chosen.map((c) => ({ ...c, uid: `${c.id}_b` })),
    ]);
    setCards(deck);
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setBlocked(false);
    setElapsed(0);
    setStartT(Date.now());
    tracker.start(playLevelRef.current);
    setPhase('play');
  }

  useEffect(() => {
    if (phase !== 'play' || !startT) return;
    timer.current = setInterval(() => setElapsed(Math.floor((Date.now() - startT) / 1000)), 500);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [phase, startT]);

  function flip(uid: string) {
    if (blocked || flipped.length === 2 || flipped.includes(uid) || matched.includes(uid)) return;
    const nf = [...flipped, uid];
    setFlipped(nf);
    if (nf.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nf.map((id) => cards.find((c) => c.uid === id)!);
      if (a.id === b.id) {
        const nm = [...matched, ...nf];
        setMatched(nm);
        setFlipped([]);
        if (nm.length === cards.length) {
          if (timer.current) clearInterval(timer.current);
          setPhase('complete');
        }
      } else {
        setBlocked(true);
        setTimeout(() => {
          setFlipped([]);
          setBlocked(false);
        }, 1000);
      }
    }
  }

  useEffect(() => {
    if (phase === 'complete') {
      const duration = startT ? Date.now() - startT : null;
      const sc = pairsScore(PAIRS, moves);
      setOutcome(recordSession('pairs', playLevelRef.current, sc, PAIRS, duration));
      tracker.complete(playLevelRef.current, (sc / PAIRS) * 100, duration);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Progress for exercise_abandoned (the tracker reports it if the screen is left early).
  useEffect(() => {
    tracker.setProgress((matched.length / 2 / PAIRS) * 100);
  }, [matched.length, PAIRS, tracker]);

  if (!authReady) return null;
  if (!authUser) return <Redirect href="/register" />;
  if (!player) return <Redirect href="/onboarding" />;

  if (phase === 'intro') {
    return (
      <Screen player={player} title="Matching Pairs" subtitle="Visual Memory" onBack={goBack} headerColor={colors.teal} footer={<PrimaryBtn color={colors.tealBtn} icon={<Ionicons name="play" size={18} color="#fff" />} disabled={!levelReady} onPress={start}>Start</PrimaryBtn>}>
        <Card accent={colors.teal}>
          <View style={styles.introPad}>
            <View style={[styles.introIconCircle, { backgroundColor: `${colors.teal}1A` }]}>
              <Icon name="palette" size={40} color={colors.teal} />
            </View>
            <Text style={styles.introTitle}>Matching Pairs</Text>
            <View style={[styles.domainPill, { backgroundColor: colors.tealL }]}>
              <Text style={[styles.domainPillText, { color: colors.tealText }]}>Visual Memory</Text>
            </View>
            <Text style={styles.introBody}>Flip two cards at a time and find all {PAIRS} matching pairs.</Text>

            <View style={styles.howToBox}>
              {['Tap a card to flip it', 'Remember where each image is'].map((text, i) => (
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
              <Text style={styles.levelRowValue}>{PAIRS} pairs · {PAIRS * 2} cards</Text>
            </View>

          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'play') {
    return (
      <Screen player={player} title={`Matched: ${matched.length / 2}/${PAIRS}`} onBack={goBack} headerColor={colors.teal}>
        <Card>
          <View style={styles.playPad}>
            <View style={styles.statsBar}>
              {[
                ['Pairs found', `${matched.length / 2}/${PAIRS}`, colors.tealText],
                ['Moves', String(moves), colors.navy],
                ['Time', `${elapsed}s`, colors.navy],
              ].map(([l, v, c]) => (
                <View key={l} style={{ alignItems: 'center' }}>
                  <Text style={[styles.statsBarValue, { color: c }]}>{v}</Text>
                  <Text style={styles.statsBarLabel}>{l}</Text>
                </View>
              ))}
            </View>

            {/* 3×4 in portrait (was 4×3 at 44% height): bigger cards that use the free space. */}
            <BoundedGrid cols={board.cols} rows={board.rows} maxVh={60} gap={12} accessibilityLabel="Memory card grid">
              {cards.map((c) => {
                const isFl = flipped.includes(c.uid) || matched.includes(c.uid);
                const isMa = matched.includes(c.uid);
                const isMismatch = blocked && isFl && !isMa;
                return (
                  <Pressable
                    key={c.uid}
                    accessibilityRole="button"
                    accessibilityLabel={isFl ? c.e : 'Hidden card'}
                    disabled={isFl}
                    onPress={() => flip(c.uid)}
                    style={[
                      styles.cardCell,
                      {
                        borderColor: isMismatch ? colors.error : isMa ? colors.success : isFl ? colors.teal : colors.border,
                        backgroundColor: isMismatch ? colors.errorL : isMa ? colors.successL : isFl ? colors.tealL : colors.navy,
                      },
                    ]}
                  >
                    {isFl ? <Illustration source={ILLUSTRATIONS[c.e]} size={board.icon} /> : null}
                  </Pressable>
                );
              })}
            </BoundedGrid>
          </View>
        </Card>
      </Screen>
    );
  }

  // complete
  const stars = moves <= PAIRS + 2 ? 3 : moves <= PAIRS * 2 ? 2 : 1;
  // Headline follows the stars (2 stars used to say "Excellent").
  const fb = sessionFeedback(stars === 3 ? 100 : stars === 2 ? 75 : 45, player.name);
  return (
    <Screen
      player={player}
      title="Session Complete"
      onBack={goBack}
      headerColor={colors.teal}
      footer={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <SecondaryBtn style={{ flex: 1 }} icon={<Ionicons name="refresh" size={18} color={colors.navy} />} onPress={() => {
            tracker.markPlayAgain();
            start();
          }}>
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
            <Text style={styles.completeSub}>All {PAIRS} pairs matched.</Text>
          </View>
          <View style={styles.statsRow}>
            {[
              ['Moves', String(moves), colors.navy],
              ['Time', `${elapsed}s`, colors.navy],
              ['Score', `${Math.round((pairsScore(PAIRS, moves) / PAIRS) * 100)}%`, colors.tealText],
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
              Visual memory and spatial reasoning — used for recognising faces and finding objects at home.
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
    playPad: { padding: 14 },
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
    statsBar: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 16, backgroundColor: colors.bg, borderRadius: 12, paddingVertical: 12 },
    statsBarValue: { fontSize: 20 * scale, fontWeight: '800', fontFamily: fonts.display },
    statsBarLabel: { fontSize: minFontSize * scale, color: colors.textM, fontWeight: '600', fontFamily: fonts.body, marginTop: 2 },
    cardCell: { flex: 1, borderWidth: 3, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
    completeTitle: { fontFamily: fonts.display, fontWeight: '800', fontSize: 24 * scale, color: colors.navy, marginBottom: 6, textAlign: 'center' },
    completeSub: { fontSize: (bodyFontSize + 1) * scale, color: colors.textM, fontFamily: fonts.body },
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
