import {
  Card,
  Icon,
  Illustration,
  PrimaryBtn,
  ResultHeader,
  Screen,
  SecondaryBtn,
  StarRating,
  TileGrid,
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
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ILLUSTRATIONS } from '../../lib/illustrations';
import { LevelNote } from '../../lib/LevelBits';
import { useExerciseTracker } from '../../lib/exerciseTracking';
import { usePlayer } from '../../lib/PlayerContext';
import { recordSession, useExerciseLevel, type LevelOutcome } from '../../lib/progress';

interface Item {
  id: string;
  l: string;
}

const ITEMS: Item[] = [
  { id: 'milk', l: 'Milk' }, { id: 'bread', l: 'Bread' },
  { id: 'eggs', l: 'Eggs' }, { id: 'butter', l: 'Butter' },
  { id: 'apples', l: 'Apples' }, { id: 'tomato', l: 'Tomatoes' },
  { id: 'cheese', l: 'Cheese' }, { id: 'chicken', l: 'Chicken' },
  { id: 'carrots', l: 'Carrots' }, { id: 'potato', l: 'Potatoes' },
  { id: 'onions', l: 'Onions' }, { id: 'yogurt', l: 'Yogurt' },
  { id: 'coffee', l: 'Coffee' }, { id: 'tea', l: 'Tea' },
  { id: 'sugar', l: 'Sugar' }, { id: 'flour', l: 'Flour' },
  { id: 'rice', l: 'Rice' }, { id: 'pasta', l: 'Pasta' },
  { id: 'fish', l: 'Fish' }, { id: 'lemons', l: 'Lemons' },
  { id: 'berry', l: 'Strawberries' }, { id: 'banana', l: 'Bananas' },
  { id: 'orange', l: 'Oranges' }, { id: 'grapes', l: 'Grapes' },
];

const SL_LEVELS = [
  { n: 1, items: 4, secs: 10, label: 'Warm-up' },
  { n: 2, items: 5, secs: 12, label: 'Easy' },
  { n: 3, items: 6, secs: 14, label: 'Moderate' },
  { n: 4, items: 7, secs: 16, label: 'Challenging' },
  { n: 5, items: 8, secs: 18, label: 'Expert' },
  { n: 6, items: 9, secs: 20, label: 'Advanced' },
  { n: 7, items: 10, secs: 22, label: 'Master' },
];

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

type Phase = 'intro' | 'memorise' | 'recall' | 'result' | 'complete';
interface RoundRecord {
  round: number;
  target: Item[];
  sel: Item[];
  c: number;
  tot: number;
}

const TOTAL = 3;

export default function ShoppingListScreen() {
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);
  const router = useRouter();
  const { authReady, authUser, player } = usePlayer();
  const [phase, setPhase] = useState<Phase>('intro');
  // Saved per-exercise level (from earlier sessions); in-session level-ups still happen on perfect rounds.
  const { level: savedLevel, ready: levelReady } = useExerciseLevel('shopping');
  const [lvl, setLvl] = useState(savedLevel - 1);
  const [outcome, setOutcome] = useState<LevelOutcome | null>(null);
  const tracker = useExerciseTracker('shopping');
  const [round, setRound] = useState(1);
  const [target, setTarget] = useState<Item[]>([]);
  const [pool, setPool] = useState<Item[]>([]);
  const [sel, setSel] = useState<Item[]>([]);
  const [t, setT] = useState(0);
  const [score, setScore] = useState({ c: 0, tot: 0 });
  const [rounds, setRounds] = useState<RoundRecord[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionStart = useRef<number | null>(null);
  const cfg = SL_LEVELS[Math.min(lvl, SL_LEVELS.length - 1)];

  const goBack = () => router.replace('/');

  useEffect(() => {
    if (phase === 'intro') setLvl(Math.min(savedLevel - 1, SL_LEVELS.length - 1));
  }, [savedLevel, phase]);

  // Takes the level explicitly: after a level-up, `cfg` from this render is still the
  // old level, which made round 2 say "Remember these 5 items" while showing 4.
  const startRound = useCallback((levelIdx: number) => {
    const c = SL_LEVELS[Math.min(levelIdx, SL_LEVELS.length - 1)];
    if (!sessionStart.current) {
      sessionStart.current = Date.now();
      tracker.start(c.n);
    }
    const its = shuffle(ITEMS).slice(0, c.items);
    const dist = shuffle(ITEMS.filter((p) => !its.find((i) => i.id === p.id))).slice(0, c.items);
    setTarget(its);
    setPool(shuffle([...its, ...dist]));
    setSel([]);
    setT(c.secs);
    setPhase('memorise');
  }, [tracker]);

  useEffect(() => {
    if (phase !== 'memorise') return;
    timer.current = setInterval(() => {
      setT((prev) => {
        if (prev <= 1) {
          if (timer.current) clearInterval(timer.current);
          setPhase('recall');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [phase]);

  function toggle(item: Item) {
    setSel((p) => (p.find((s) => s.id === item.id) ? p.filter((s) => s.id !== item.id) : p.length < cfg.items ? [...p, item] : p));
  }

  function submit() {
    const c = sel.filter((s) => target.find((tg) => tg.id === s.id)).length;
    setScore((sc) => ({ c: sc.c + c, tot: sc.tot + cfg.items }));
    setRounds((p) => [...p, { round, target, sel: [...sel], c, tot: cfg.items }]);
    setPhase('result');
  }

  function next() {
    if (round >= TOTAL) {
      setPhase('complete');
      return;
    }
    const last = rounds[rounds.length - 1];
    const nextLvl = last && last.c === last.tot ? Math.min(lvl + 1, SL_LEVELS.length - 1) : lvl;
    setLvl(nextLvl);
    setRound((r) => r + 1);
    startRound(nextLvl);
  }

  // Progress for exercise_abandoned (the tracker reports it if the screen is left early).
  useEffect(() => {
    tracker.setProgress((rounds.length / TOTAL) * 100);
  }, [rounds.length, tracker]);

  function playAgain() {
    tracker.markPlayAgain();
    setRound(1);
    setScore({ c: 0, tot: 0 });
    setRounds([]);
    setOutcome(null);
    sessionStart.current = null;
    setLvl(savedLevel - 1);
    setPhase('intro');
  }

  useEffect(() => {
    if (phase === 'complete') {
      const duration = sessionStart.current ? Date.now() - sessionStart.current : null;
      setOutcome(recordSession('shopping', cfg.n, score.c, score.tot, duration));
      tracker.complete(cfg.n, score.tot > 0 ? (score.c / score.tot) * 100 : 0, duration);
    }
  }, [phase]);

  // Session guard (same rule as the main menu): while the session/profile check
  // runs show nothing; no session -> registration; session without profile ->
  // onboarding. Previously this was `if (!player) return null`, which left the
  // screen permanently blank for users without a session.
  if (!authReady) return null;
  if (!authUser) return <Redirect href="/register" />;
  if (!player) return <Redirect href="/onboarding" />;

  if (phase === 'intro') {
    return (
      <Screen player={player} title="Shopping List" subtitle="Working Memory" onBack={goBack} headerColor={colors.teal} footer={<PrimaryBtn color={colors.tealBtn} icon={<Ionicons name="play" size={18} color="#fff" />} disabled={!levelReady} onPress={() => startRound(lvl)}>Start round 1 of {TOTAL}</PrimaryBtn>}>
        <Card accent={colors.teal}>
          <View style={styles.introPad}>
            <View style={[styles.introIconCircle, { backgroundColor: `${colors.teal}1A` }]}>
              <Icon name="cart" size={40} color={colors.teal} />
            </View>
            <Text style={styles.introTitle}>Shopping List</Text>
            <View style={[styles.domainPill, { backgroundColor: colors.tealL }]}>
              <Text style={[styles.domainPillText, { color: colors.tealText }]}>Working Memory</Text>
            </View>

            <View style={styles.howToBox}>
              <Text style={styles.howToHeading}>How to play:</Text>
              {[
                `Study the list for ${cfg.secs} seconds`,
                'Tap all the items you remember',
              ].map((text, i) => (
                <View key={text} style={styles.howToRow}>
                  <View style={[styles.howToBadge, { backgroundColor: colors.tealL }]}>
                    <Text style={[styles.howToBadgeText, { color: colors.tealText }]}>{i + 1}</Text>
                  </View>
                  <Text style={styles.howToText}>{text}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.levelRow, { backgroundColor: colors.tealL }]}>
              <Text style={[styles.levelRowLabel, { color: colors.tealText }]}>
                Level {cfg.n} of {SL_LEVELS.length} · {cfg.label}
              </Text>
              <Text style={styles.levelRowValue}>
                {cfg.items} items · {cfg.secs}s
              </Text>
            </View>

          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'memorise') {
    return (
      <Screen player={player} title={`Round ${round}/${TOTAL}`} subtitle="Study" onBack={goBack} headerColor={colors.teal}>
        <Card>
          <View style={styles.pad}>
            <View style={{ marginBottom: spacing.lg }}>
              <TimerBar fraction={t / cfg.secs} label={`${t} seconds left`} />
            </View>
            <Text style={styles.sectionTitle}>Remember these {cfg.items} items:</Text>
            <TileGrid cols={3} gap={12} minTileWidth={88 * scale}>
              {target.map((item) => (
                <View key={item.id} style={[styles.memoTile, { backgroundColor: colors.tealL, borderColor: colors.teal }]}>
                  <Illustration source={ILLUSTRATIONS[item.id]} size={56} />
                  <Text style={styles.memoTileLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{item.l}</Text>
                </View>
              ))}
            </TileGrid>
            <Text style={styles.hintText}>The list will hide automatically when the timer ends.</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'recall') {
    return (
      <Screen
        player={player}
        title={`Round ${round}/${TOTAL}`}
        subtitle="Recall"
        onBack={goBack}
        headerColor={colors.teal}
        footer={
          <PrimaryBtn color={colors.tealBtn} icon={<Ionicons name="checkmark" size={18} color="#fff" />} disabled={sel.length === 0} onPress={submit}>
            Submit my answers
          </PrimaryBtn>
        }
      >
        <Card>
          <View style={styles.pad}>
            <Text style={styles.sectionTitle}>Which items were on the list?</Text>
            <View style={styles.counterWrap}>
              <View style={styles.counterPill}>
                <Text style={styles.counterLabel}>Selected:</Text>
                <Text style={[styles.counterValue, { color: colors.tealText }]}>
                  {sel.length} / {cfg.items}
                </Text>
              </View>
            </View>

            <TileGrid cols={3} gap={12} minTileWidth={88 * scale}>
              {pool.map((item) => {
                const isSel = !!sel.find((x) => x.id === item.id);
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSel }}
                    accessibilityLabel={`${item.l}${isSel ? ' — selected' : ''}`}
                    onPress={() => toggle(item)}
                    style={[styles.recallTile, { backgroundColor: isSel ? colors.tealL : '#fff', borderColor: isSel ? colors.teal : colors.border }]}
                  >
                    <Illustration source={ILLUSTRATIONS[item.id]} size={48} style={{ opacity: isSel ? 1 : 0.85 }} />
                    <Text style={styles.recallTileLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{item.l}</Text>
                    {isSel ? (
                      <View style={styles.checkBadge}>
                        <Ionicons name="checkmark" size={14} color="#fff" />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </TileGrid>
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'result') {
    const last = rounds[rounds.length - 1];
    return (
      <Screen
        player={player}
        title={`Round ${round}/${TOTAL}`}
        subtitle="Result"
        onBack={goBack}
        headerColor={colors.teal}
        footer={
          <PrimaryBtn color={colors.tealBtn} icon={<Ionicons name="arrow-forward" size={18} color="#fff" />} onPress={next}>
            {round >= TOTAL ? 'See final results' : `Round ${round + 1}`}
          </PrimaryBtn>
        }
      >
        <Card>
          <View style={styles.pad}>
            <ResultHeader correct={last.c} total={last.tot} />
            <Text style={styles.sectionTitle}>Your answers:</Text>
            <TileGrid cols={4} gap={10} minTileWidth={86 * scale}>
              {last.target.map((item) => {
                const was = !!last.sel.find((s) => s.id === item.id);
                return (
                  <View
                    key={item.id}
                    style={[styles.reviewTile, { borderColor: was ? colors.success : colors.error, backgroundColor: was ? colors.successL : colors.errorL }]}
                  >
                    <Illustration source={ILLUSTRATIONS[item.id]} size={40} />
                    <Text style={styles.reviewTileLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{item.l}</Text>
                    <View style={[styles.reviewBadge, { backgroundColor: was ? colors.success : colors.error }]}>
                      <Ionicons name={was ? 'checkmark' : 'close'} size={13} color="#fff" />
                    </View>
                  </View>
                );
              })}
            </TileGrid>
          </View>
        </Card>
      </Screen>
    );
  }

  // complete
  const tp = Math.round((score.c / score.tot) * 100);
  const fb = sessionFeedback(tp, player.name);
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
            <Text style={styles.completeSub}>{fb.note}</Text>
          </View>

          <View style={styles.statsRow}>
            {[
              ['Recalled', String(score.c), colors.navy],
              ['Total', String(score.tot), colors.navy],
              ['Accuracy', `${tp}%`, colors.tealText],
            ].map(([l, v, c]) => (
              <View key={l} style={styles.statBox}>
                <Text style={[styles.statValue, { color: c }]}>{v}</Text>
                <Text style={styles.statLabel}>{l}</Text>
              </View>
            ))}
          </View>

          <View style={{ marginBottom: spacing.lg }}>
            {rounds.map((r, i) => (
              <View key={i} style={styles.roundBarRow}>
                <Text style={styles.roundBarLabel}>Round {r.round}</Text>
                <View style={styles.roundBarTrack}>
                  <View style={[styles.roundBarFill, { width: `${(r.c / r.tot) * 100}%`, backgroundColor: r.c === r.tot ? colors.mint : colors.teal }]} />
                </View>
                <Text style={styles.roundBarValue}>
                  {r.c}/{r.tot}
                </Text>
              </View>
            ))}
          </View>

          <LevelNote outcome={outcome} />

          <View style={[styles.trainedBox, { backgroundColor: colors.tealL, borderColor: `${colors.teal}44` }]}>
            <Text style={styles.trainedText}>
              <Text style={{ fontWeight: '700', color: colors.tealText }}>What you trained: </Text>
              Working memory and episodic recall — used every day for remembering names, appointments, shopping, and instructions.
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
  },
  howToBox: {
    width: '100%',
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  howToHeading: {
    fontWeight: '700',
    color: colors.navy,
    fontSize: (bodyFontSize) * scale,
    marginBottom: 14,
    fontFamily: fonts.body,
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
  howToBadgeText: {
    fontSize: (18) * scale,
    fontWeight: '700',
    fontFamily: fonts.display,
  },
  howToText: {
    fontSize: (bodyFontSize) * scale,
    color: colors.textM,
    fontWeight: '600',
    flex: 1,
    fontFamily: fonts.body,
  },
  // flexWrap: on a narrow screen / large text the two labels go onto two lines instead of overlapping
  // (same as the other five games).
  levelRow: {
    width: '100%',
    borderRadius: radius.sm,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: spacing.xl,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 4,
  },
  levelRowLabel: { fontWeight: '600', fontSize: (bodyFontSize) * scale, fontFamily: fonts.body, flexShrink: 1 },
  levelRowValue: { fontWeight: '700', color: colors.navy, fontSize: (bodyFontSize + 1) * scale, fontFamily: fonts.body, flexShrink: 1 },
  footnote: {
    textAlign: 'center',
    fontSize: (minFontSize) * scale,
    color: colors.textM,
    marginTop: 14,
    fontFamily: fonts.body,
  },
  sectionTitle: {
    fontFamily: fonts.display,
    fontWeight: '800',
    fontSize: (22) * scale,
    color: colors.navy,
    textAlign: 'center',
    marginBottom: 20,
  },
  itemGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  memoTile: {
    width: '100%',
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 8,
    borderWidth: 2,
  },
  memoTileLabel: {
    fontSize: (bodyFontSize) * scale,
    fontWeight: '700',
    color: colors.navy,
    textAlign: 'center',
    fontFamily: fonts.body,
  },
  hintText: {
    textAlign: 'center',
    color: colors.textM,
    fontSize: (bodyFontSize) * scale,
    marginTop: 18,
    fontWeight: '600',
    fontFamily: fonts.body,
  },
  counterWrap: { alignItems: 'center', marginBottom: 20 },
  counterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.bg,
    borderRadius: 100,
    paddingHorizontal: 22,
    paddingVertical: 8,
  },
  counterLabel: { fontSize: (bodyFontSize) * scale, color: colors.textM, fontWeight: '600', fontFamily: fonts.body },
  counterValue: { fontSize: (20) * scale, fontWeight: '800', fontFamily: fonts.display },
  recallTile: {
    width: '100%',
    minHeight: 96,
    borderRadius: 16,
    borderWidth: 3,
    paddingVertical: 14,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 7,
  },
  recallTileLabel: {
    fontSize: (bodyFontSize) * scale,
    fontWeight: '700',
    color: colors.navy,
    textAlign: 'center',
    fontFamily: fonts.body,
  },
  checkBadge: {
    position: 'absolute',
    top: 6,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reviewTile: {
    width: '100%',
    borderRadius: radius.md,
    borderWidth: 3,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 5,
  },
  reviewTileLabel: {
    fontSize: (minFontSize + 1) * scale,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    fontFamily: fonts.body,
  },
  reviewBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeTitle: {
    fontFamily: fonts.display,
    fontWeight: '800',
    fontSize: (24) * scale,
    color: colors.navy,
    marginBottom: 6,
    textAlign: 'center',
  },
  completeSub: {
    fontSize: (bodyFontSize + 1) * scale,
    color: colors.textM,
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
  roundBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  roundBarLabel: { color: colors.textM, fontSize: (bodyFontSize) * scale, width: 76, fontWeight: '600', fontFamily: fonts.body },
  roundBarTrack: { flex: 1, height: 10, backgroundColor: '#DDE8EE', borderRadius: 6, overflow: 'hidden' },
  roundBarFill: { height: '100%', borderRadius: 6 },
  roundBarValue: { fontSize: (bodyFontSize) * scale, fontWeight: '700', color: colors.navy, width: 44, textAlign: 'right', fontFamily: fonts.body },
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

