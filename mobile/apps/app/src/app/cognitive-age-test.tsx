import {
  Card,
  Icon,
  Illustration,
  Numpad,
  PrimaryBtn,
  Screen,
  SecondaryBtn,
  TileGrid,
  TimerBar,
  bodyFontSize,
  colors,
  fonts,
  minFontSize,
  radius,
  spacing,
  useTextScale,
} from '@clive/design-system';
import { ITEMS, ODD_ILLUSTRATED, ODD_SETS, computeCognitiveAge, shuffle, type OddItem, type OddSet, type ShoppingItem } from '@clive/exercises';
import { logCognitiveTest, trackEvent } from '@clive/supabase-client';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ILLUSTRATIONS } from '../lib/illustrations';
import { usePlayer } from '../lib/PlayerContext';

type Phase = 'intro' | 'chain-show' | 'chain-recall' | 'odd' | 'shop-study' | 'shop-recall' | 'result';

const CHAIN_LEN = 3;
const ODD_TIME = 8;
const SHOP_ITEMS = 4;
const SHOP_SECS = 6;

export default function CognitiveAgeTestScreen() {
  const router = useRouter();
  const { authReady, authUser, player } = usePlayer();
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);

  const [phase, setPhase] = useState<Phase>('intro');

  const [chainSeq, setChainSeq] = useState<number[]>([]);
  const [chainShowIdx, setChainShowIdx] = useState(0);
  const [chainInput, setChainInput] = useState<number[]>([]);
  const [chainCorrect, setChainCorrect] = useState(0);

  const [oddRound, setOddRound] = useState(1);
  const [oddCurrent, setOddCurrent] = useState<OddSet | null>(null);
  const [oddGrid, setOddGrid] = useState<OddItem[]>([]);
  const [oddT, setOddT] = useState(0);
  const [oddAnswered, setOddAnswered] = useState(false);
  const [oddResults, setOddResults] = useState<{ correct: boolean; timeUsed: number }[]>([]);
  const oddTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const [shopTarget, setShopTarget] = useState<ShoppingItem[]>([]);
  const [shopPool, setShopPool] = useState<ShoppingItem[]>([]);
  const [shopSel, setShopSel] = useState<ShoppingItem[]>([]);
  const [shopT, setShopT] = useState(0);
  const shopTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const [cogAge, setCogAge] = useState<number | null>(null);
  const [domainScores, setDomainScores] = useState<Record<string, number> | null>(null);
  const startedAt = useRef<number | null>(null);

  const goBack = () => router.replace('/');

  function startTest() {
    startedAt.current = Date.now();
    trackEvent('cog_test_started', { attempt_no: 1 });
    startChain();
  }

  function startChain() {
    const s = Array.from({ length: CHAIN_LEN }, () => Math.floor(Math.random() * 9) + 1);
    setChainSeq(s);
    setChainShowIdx(0);
    setChainInput([]);
    setPhase('chain-show');
  }

  useEffect(() => {
    if (phase !== 'chain-show') return;
    if (chainShowIdx >= chainSeq.length) {
      const ti = setTimeout(() => setPhase('chain-recall'), 600);
      return () => clearTimeout(ti);
    }
    const ti = setTimeout(() => setChainShowIdx((i) => i + 1), 900);
    return () => clearTimeout(ti);
  }, [phase, chainShowIdx, chainSeq.length]);

  function chainTap(n: number) {
    if (chainInput.length >= chainSeq.length) return;
    const ni = [...chainInput, n];
    setChainInput(ni);
    if (ni.length === chainSeq.length) {
      const rev = [...chainSeq].reverse();
      const c = ni.filter((v, i) => v === rev[i]).length;
      setChainCorrect(c);
      setTimeout(() => startOdd(1), 500);
    }
  }

  function startOdd(r: number) {
    const set = ODD_SETS[Math.floor(Math.random() * ODD_SETS.length)];
    setOddCurrent(set);
    setOddGrid(shuffle([...set.items]));
    setOddT(ODD_TIME);
    setOddAnswered(false);
    setOddRound(r);
    setPhase('odd');
  }

  useEffect(() => {
    if (phase !== 'odd' || oddAnswered) return;
    oddTimer.current = setInterval(() => {
      setOddT((prev) => {
        if (prev <= 1) {
          if (oddTimer.current) clearInterval(oddTimer.current);
          oddAnswer(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (oddTimer.current) clearInterval(oddTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, oddRound, oddAnswered]);

  function oddAnswer(item: OddItem | null) {
    if (oddTimer.current) clearInterval(oddTimer.current);
    if (oddAnswered || !oddCurrent) return;
    const correct = item !== null && item === oddCurrent.odd;
    const timeUsed = correct ? ODD_TIME - oddT : ODD_TIME;
    setOddAnswered(true);
    setOddResults((p) => [...p, { correct, timeUsed }]);
    setTimeout(() => {
      if (oddRound >= 2) startShopping();
      else startOdd(2);
    }, 500);
  }

  function startShopping() {
    const its = shuffle(ITEMS).slice(0, SHOP_ITEMS);
    const dist = shuffle(ITEMS.filter((p) => !its.find((i) => i.id === p.id))).slice(0, SHOP_ITEMS);
    setShopTarget(its);
    setShopPool(shuffle([...its, ...dist]));
    setShopSel([]);
    setShopT(SHOP_SECS);
    setPhase('shop-study');
  }

  useEffect(() => {
    if (phase !== 'shop-study') return;
    shopTimer.current = setInterval(() => {
      setShopT((prev) => {
        if (prev <= 1) {
          if (shopTimer.current) clearInterval(shopTimer.current);
          setPhase('shop-recall');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (shopTimer.current) clearInterval(shopTimer.current);
    };
  }, [phase]);

  function shopToggle(item: ShoppingItem) {
    setShopSel((p) => (p.find((s) => s.id === item.id) ? p.filter((s) => s.id !== item.id) : p.length < SHOP_ITEMS ? [...p, item] : p));
  }

  function finishShopping() {
    const c = shopSel.filter((s) => shopTarget.find((t) => t.id === s.id)).length;
    finalize(c);
  }

  function finalize(shopCorrect: number) {
    const workingMemAcc = chainCorrect / CHAIN_LEN;
    const episodicAcc = shopCorrect / SHOP_ITEMS;
    const avgReaction = oddResults.length ? oddResults.reduce((a, b) => a + b.timeUsed, 0) / oddResults.length : ODD_TIME;
    const reactionScore = Math.max(0, Math.min(1, (10 - avgReaction) / 6));
    const composite = (reactionScore + workingMemAcc + episodicAcc) / 3;
    const age = computeCognitiveAge(composite);
    const scores = {
      reactionTimeSec: Math.round(avgReaction * 10) / 10,
      workingMemAcc: Math.round(workingMemAcc * 100) / 100,
      episodicAcc: Math.round(episodicAcc * 100) / 100,
      composite: Math.round(composite * 100) / 100,
    };
    setCogAge(age);
    setDomainScores(scores);
    logCognitiveTest(age, scores);
    const duration = startedAt.current ? Math.round((Date.now() - startedAt.current) / 1000) : 0;
    trackEvent('cog_test_completed', { attempt_no: 1, duration_s: duration });
    setPhase('result');
  }

  function testAgain() {
    setOddResults([]);
    setChainCorrect(0);
    setPhase('intro');
  }

  if (!authReady) return null;
  if (!authUser) return <Redirect href="/register" />;
  if (!player) return <Redirect href="/onboarding" />;

  if (phase === 'intro') {
    return (
      <Screen player={player} title="Cognitive Age Test" subtitle="~60 seconds" onBack={goBack} headerColor={colors.navy} footer={<PrimaryBtn color={colors.navy} icon={<Ionicons name="play" size={18} color="#fff" />} onPress={startTest}>Start test</PrimaryBtn>}>
        <Card accent={colors.gold}>
          <View style={styles.introPad}>
            <View style={[styles.introIconCircle, { backgroundColor: `${colors.navy}1A` }]}>
              <Icon name="mind" size={40} color={colors.navy} />
            </View>
            <Text style={styles.introTitle}>Test Your Cognitive Age</Text>
            <View style={styles.domainPill}>
              <Text style={styles.domainPillText}>3 quick rounds</Text>
            </View>
            <Text style={styles.introBody}>A short check-in combining memory, attention, and recall — about a minute.</Text>

            <View style={styles.howToBox}>
              {['Remember 3 digits, then type them backwards', 'Spot the odd item — twice, against the clock', 'Study a short list, then recall it'].map((text, i) => (
                <View key={text} style={styles.howToRow}>
                  <View style={[styles.howToBadge, { backgroundColor: colors.tealL }]}>
                    <Text style={[styles.howToBadgeText, { color: colors.tealText }]}>{i + 1}</Text>
                  </View>
                  <Text style={styles.howToText}>{text}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.footnote}>An informal check-in for training purposes — not a medical diagnosis.</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'chain-show') {
    return (
      <Screen player={player} title="Round 1 of 3" subtitle="Watch" onBack={goBack} headerColor={colors.navy}>
        <Card>
          <View style={[styles.pad, { alignItems: 'center' }]}>
            <Text style={styles.watchHint}>
              Watch the numbers — you will type them in <Text style={{ color: colors.goldText, fontWeight: '700' }}>reverse order</Text>
            </Text>
            <View style={styles.digitStage}>
              {chainShowIdx < chainSeq.length ? (
                <View style={styles.digitBox}>
                  <Text style={styles.digitBoxText}>{chainSeq[chainShowIdx]}</Text>
                </View>
              ) : (
                <Text style={styles.getReady}>Get ready...</Text>
              )}
            </View>
            <View style={styles.dotsRow}>
              {chainSeq.map((_, i) => (
                <View key={i} style={[styles.dot, { backgroundColor: i < chainShowIdx ? colors.mint : '#DDE8EE' }]} />
              ))}
            </View>
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'chain-recall') {
    return (
      <Screen player={player} title="Round 1 of 3" subtitle="Your turn" onBack={goBack} headerColor={colors.navy}>
        <Card>
          <View style={styles.pad}>
            <Text style={styles.recallHint}>
              Type the {chainSeq.length} digits in <Text style={{ color: colors.goldText }}>reverse order</Text>
            </Text>
            <View style={styles.answerRow}>
              {Array.from({ length: chainSeq.length }).map((_, i) => (
                <View key={i} style={[styles.answerBox, { borderColor: chainInput[i] !== undefined ? colors.mint : colors.border, backgroundColor: chainInput[i] !== undefined ? colors.mintL : '#fff' }]}>
                  <Text style={styles.answerBoxText}>{chainInput[i] !== undefined ? chainInput[i] : ''}</Text>
                </View>
              ))}
            </View>
            <Numpad
              tint={colors.mintL}
              onDigit={chainTap}
              onDelete={() => setChainInput((p) => p.slice(0, -1))}
            />
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'odd' && oddCurrent) {
    return (
      <Screen player={player} title="Round 2 of 3" subtitle={`Odd one · ${oddRound} of 2`} onBack={goBack} headerColor={colors.mint}>
        <Card>
          <View style={styles.pad}>
            <View style={{ marginBottom: spacing.lg }}>
              <TimerBar fraction={oddT / ODD_TIME} label={`${oddT} seconds`} />
            </View>
            <View style={[styles.hintBox, { backgroundColor: colors.mintL }]}>
              <Text style={[styles.hintText, { color: colors.goldText }]}>Tap the item that is different from all others</Text>
            </View>
            <TileGrid cols={3} gap={10}>
              {oddGrid.map((item, i) => (
                <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Item ${i + 1}`} disabled={oddAnswered} onPress={() => oddAnswer(item)} style={styles.oddCell}>
                  {ODD_ILLUSTRATED.has(item.icon) ? (
                    <Illustration source={ILLUSTRATIONS[item.icon]} size={44} />
                  ) : (
                    <Icon name={item.icon as never} color={item.color} size={Math.round(44 * (item.scale ?? 1))} />
                  )}
                </Pressable>
              ))}
            </TileGrid>
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'shop-study') {
    return (
      <Screen player={player} title="Round 3 of 3" subtitle="Study" onBack={goBack} headerColor={colors.teal}>
        <Card>
          <View style={styles.pad}>
            <View style={{ marginBottom: spacing.lg }}>
              <TimerBar fraction={shopT / SHOP_SECS} label={`${shopT} seconds`} />
            </View>
            <Text style={styles.recallHint}>Remember these items</Text>
            <TileGrid cols={2} gap={12}>
              {shopTarget.map((it) => (
                <View key={it.id} style={styles.shopTile}>
                  <Illustration source={ILLUSTRATIONS[it.id]} size={44} />
                  <Text style={styles.shopTileLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{it.l}</Text>
                </View>
              ))}
            </TileGrid>
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'shop-recall') {
    return (
      <Screen
        player={player}
        title="Round 3 of 3"
        subtitle="Recall"
        onBack={goBack}
        headerColor={colors.teal}
        footer={
          <PrimaryBtn color={colors.tealBtn} icon={<Ionicons name="checkmark" size={18} color="#fff" />} disabled={shopSel.length === 0} onPress={finishShopping}>
            See my result
          </PrimaryBtn>
        }
      >
        <Card>
          <View style={styles.pad}>
            <Text style={styles.recallHint}>Tap the {SHOP_ITEMS} items you remember</Text>
            <TileGrid cols={3} gap={10} style={{ marginBottom: spacing.lg }}>
              {shopPool.map((item) => {
                const picked = !!shopSel.find((s) => s.id === item.id);
                return (
                  <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: picked }} onPress={() => shopToggle(item)} style={[styles.shopRecallTile, { borderColor: picked ? colors.teal : colors.border, backgroundColor: picked ? colors.tealL : '#fff' }]}>
                    <Illustration source={ILLUSTRATIONS[item.id]} size={34} style={{ opacity: picked ? 1 : 0.85 }} />
                    <Text style={styles.shopRecallLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{item.l}</Text>
                  </Pressable>
                );
              })}
            </TileGrid>
          </View>
        </Card>
      </Screen>
    );
  }

  // result
  return (
    <Screen
      player={player}
      title="Your Result"
      onBack={goBack}
      headerColor={colors.navy}
      footer={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <SecondaryBtn style={{ flex: 1 }} icon={<Ionicons name="refresh" size={18} color={colors.navy} />} onPress={testAgain}>
            Test again
          </SecondaryBtn>
          <PrimaryBtn style={{ flex: 1 }} color={colors.navy} icon={<Ionicons name="home" size={18} color="#fff" />} onPress={goBack}>
            Dashboard
          </PrimaryBtn>
        </View>
      }
    >
      <Card>
        <View style={styles.pad}>
          <View style={[styles.resultBanner, { backgroundColor: colors.tealL, borderColor: `${colors.teal}33` }]}>
            <Text style={styles.resultLabel}>Your cognitive age is approximately</Text>
            <Text style={styles.resultAge}>{cogAge}</Text>
            <Text style={styles.resultYears}>years</Text>
          </View>

          <View style={styles.domainRow}>
            {domainScores &&
              [
                ['Working memory', `${Math.round(domainScores.workingMemAcc * 100)}%`, colors.goldText],
                ['Attention', `${domainScores.reactionTimeSec}s avg`, colors.tealText],
                ['Recall', `${Math.round(domainScores.episodicAcc * 100)}%`, colors.goldText],
              ].map(([l, v, c]) => (
                <View key={l} style={styles.domainBox}>
                  <Text style={[styles.domainValue, { color: c }]}>{v}</Text>
                  <Text style={styles.domainLabel}>{l}</Text>
                </View>
              ))}
          </View>

          <View style={styles.disclaimerBox}>
            <Text style={styles.disclaimerText}>
              This is an informal, self-comparison estimate against typical scores for your age group — not a clinical or diagnostic result. Keep training daily to track your trend over time.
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
    domainPill: { borderRadius: radius.full, paddingHorizontal: 18, paddingVertical: 6, marginBottom: 18, backgroundColor: '#FCEFCB' },
    domainPillText: { fontWeight: '700', fontSize: minFontSize * scale, letterSpacing: 1, textTransform: 'uppercase', textAlign: 'center', color: '#7A5D1E' },
    introBody: { fontSize: (bodyFontSize + 1) * scale, color: colors.textM, lineHeight: 26 * scale, textAlign: 'center', marginBottom: spacing.lg, fontFamily: fonts.body },
    howToBox: { width: '100%', backgroundColor: colors.bg, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.xl },
    howToRow: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 12 },
    howToBadge: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    howToBadgeText: { fontSize: 18 * scale, fontWeight: '700', fontFamily: fonts.display },
    howToText: { fontSize: bodyFontSize * scale, color: colors.textM, fontWeight: '600', flex: 1, fontFamily: fonts.body },
    footnote: { textAlign: 'center', fontSize: minFontSize * scale, color: colors.textM, marginTop: 14, fontFamily: fonts.body },
    watchHint: { fontSize: (bodyFontSize + 1) * scale, color: colors.textM, marginBottom: 22, fontWeight: '600', textAlign: 'center', fontFamily: fonts.body },
    digitStage: { minHeight: 140, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
    digitBox: { width: 120, height: 120, borderRadius: 24, backgroundColor: colors.mintL, borderWidth: 4, borderColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
    digitBoxText: { fontSize: 64, fontWeight: '800', color: colors.navy, fontFamily: fonts.display },
    getReady: { fontSize: 22 * scale, color: colors.goldText, fontWeight: '700' },
    dotsRow: { flexDirection: 'row', gap: 10, justifyContent: 'center' },
    dot: { width: 16, height: 16, borderRadius: 8 },
    recallHint: { textAlign: 'center', fontSize: (bodyFontSize + 1) * scale, fontWeight: '700', color: colors.navy, marginBottom: 16, fontFamily: fonts.body },
    answerRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 22 },
    answerBox: { flex: 1, maxWidth: 54, height: 54, borderRadius: 12, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
    answerBoxText: { fontSize: 26 * scale, fontWeight: '800', color: colors.navy, fontFamily: fonts.display },
    numGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    numKey: { width: '30%', flexGrow: 1, height: 66, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 2.5, borderColor: colors.border, backgroundColor: colors.mintL },
    numKeyText: { fontSize: 26 * scale, fontWeight: '800', color: colors.navy, fontFamily: fonts.display },
    hintBox: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, marginBottom: spacing.lg, alignItems: 'center' },
    hintText: { fontSize: bodyFontSize * scale, fontWeight: '700', textAlign: 'center', fontFamily: fonts.body },
    odd3x3: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    oddCell: { width: '100%', aspectRatio: 1, minHeight: 56, borderWidth: 3, borderColor: colors.border, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
    shopGrid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    shopTile: { width: '100%', backgroundColor: colors.tealL, borderRadius: radius.md, paddingVertical: 16, paddingHorizontal: 4, alignItems: 'center', gap: 6 },
    shopTileLabel: { fontWeight: '700', color: colors.navy, fontSize: bodyFontSize * scale, fontFamily: fonts.body },
    shopGrid3: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.lg },
    shopRecallTile: { width: '100%', minHeight: 90, paddingVertical: 14, paddingHorizontal: 4, borderRadius: radius.md, borderWidth: 2.5, alignItems: 'center', gap: 6 },
    shopRecallLabel: { fontSize: minFontSize * scale, fontWeight: '700', color: colors.navy, fontFamily: fonts.body, textAlign: 'center' },
    resultBanner: { borderRadius: radius.lg, padding: 24, marginBottom: spacing.xl, alignItems: 'center', borderWidth: 1 },
    resultLabel: { fontSize: (bodyFontSize + 1) * scale, color: colors.textM, marginBottom: 4, fontFamily: fonts.body },
    resultAge: { fontSize: 54 * scale, fontWeight: '600', color: colors.tealText, lineHeight: 58 * scale, fontFamily: fonts.display },
    resultYears: { fontSize: minFontSize * scale, color: colors.textM, fontFamily: fonts.body },
    domainRow: { flexDirection: 'row', gap: 10, justifyContent: 'center', marginBottom: spacing.xl, flexWrap: 'wrap' },
    domainBox: { backgroundColor: colors.bg, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center', flexGrow: 1, minWidth: 90 },
    domainValue: { fontSize: 19 * scale, fontWeight: '800', fontFamily: fonts.display },
    domainLabel: { fontSize: minFontSize * scale, color: colors.textM, marginTop: 2, fontWeight: '600', fontFamily: fonts.body },
    disclaimerBox: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.lg },
    disclaimerText: { fontSize: (minFontSize + 1) * scale, color: colors.textM, lineHeight: 22 * scale, fontFamily: fonts.body },
  });
}
