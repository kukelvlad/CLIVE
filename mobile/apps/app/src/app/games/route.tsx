import {
  Card,
  Icon,
  PrimaryBtn,
  Screen,
  SecondaryBtn,
  StarRating,
  bodyFontSize,
  colors,
  fonts,
  minFontSize,
  radius,
  spacing,
  useTextScale,
} from '@clive/design-system';
import { TASKS, routeTaskLevel } from '@clive/exercises';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText, TSpan } from 'react-native-svg';

import { LevelNote } from '../../lib/LevelBits';
import { useExerciseTracker } from '../../lib/exerciseTracking';
import { usePlayer } from '../../lib/PlayerContext';
import { recordSession, useExerciseLevel, type LevelOutcome } from '../../lib/progress';
import { MAP_LABEL_FONT, mapViewBox, placeMapLabels } from '../../lib/routeLabels';

type Phase = 'intro' | 'play' | 'complete';
type MsgType = '' | 'success' | 'error';

const W = 320;
const H = 220;
const PAD = 44;
const NODE_R = 28;
const BADGE_R = 12;
/** Retries allowed before the score drops: 0 retries = 3/3, 1 = 2/3, 2 = 1/3, 3+ = 0/3. */
const ROUTE_TOTAL = 3;

function pickTask(level: number, avoid: number): number {
  const pool = TASKS.map((t, i) => ({ t, i })).filter(({ t }) => routeTaskLevel(t) === level).map(({ i }) => i);
  const options = pool.length > 1 ? pool.filter((i) => i !== avoid) : pool;
  return options.length ? options[Math.floor(Math.random() * options.length)] : 0;
}

export default function TheRouteScreen() {
  const router = useRouter();
  const { authReady, authUser, player } = usePlayer();
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);

  const [phase, setPhase] = useState<Phase>('intro');
  const { level: savedLevel, max: levelMax, ready: levelReady } = useExerciseLevel('route');
  const playLevelRef = useRef(1);
  const [taskIdx, setTaskIdx] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [outcome, setOutcome] = useState<LevelOutcome | null>(null);
  const tracker = useExerciseTracker('route');
  const [path, setPath] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState<MsgType>('');
  const [done, setDone] = useState(false);
  const sessionStart = useRef<number | null>(null);
  const task = TASKS[taskIdx];

  const goBack = () => router.replace('/');

  const maxX = Math.max(...task.nodes.map((n) => n.x));
  const maxY = Math.max(...task.nodes.map((n) => n.y));
  function pos(n: { x: number; y: number }) {
    return { x: PAD + (n.x * (W - PAD * 2)) / Math.max(maxX, 1), y: PAD + (n.y * (H - PAD * 2)) / Math.max(maxY, 1) };
  }

  // Labels sit outside the circles (below/above), placed so they never touch another circle or label.
  const mapLabels = useMemo(() => {
    const nodes = task.nodes.map((n) => ({ id: n.id, n: n.n, p: pos(n) }));
    const edges = task.edges.map(([a, b]) => ({
      a: pos(task.nodes.find((n) => n.id === a)!),
      b: pos(task.nodes.find((n) => n.id === b)!),
    }));
    const labels = placeMapLabels(nodes, edges, NODE_R);
    // Extra margin so step badges on edge nodes are not clipped by the viewBox.
    return { labels, vb: mapViewBox(nodes, labels, NODE_R + BADGE_R - 4, { w: W, h: H }) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task]);

  function tap(id: string) {
    if (done) return;
    if ((task.forbidden || []).includes(id)) {
      setMistakes((m) => m + 1);
      setMsg('That location is forbidden — your route has been reset.');
      setMsgType('error');
      setPath([]);
      return;
    }
    setPath((p) => (p[p.length - 1] === id ? p : [...p, id]));
    setMsg('');
    setMsgType('');
  }

  function check() {
    const c = task.correct;
    const ok = path.length === c.length && path.every((p, i) => p === c[i]);
    if (ok) {
      setMsg('You followed all the instructions correctly.');
      setMsgType('success');
      setDone(true);
    } else {
      setMistakes((m) => m + 1);
      setMsg("That route doesn't follow all the instructions. Try again.");
      setMsgType('error');
      setPath([]);
    }
  }

  function reset() {
    setPath([]);
    setMsg('');
    setMsgType('');
    setDone(false);
  }

  useEffect(() => {
    if (phase === 'complete') {
      const duration = sessionStart.current ? Date.now() - sessionStart.current : null;
      const sc = Math.max(0, ROUTE_TOTAL - mistakes);
      setOutcome(recordSession('route', playLevelRef.current, sc, ROUTE_TOTAL, duration));
      tracker.complete(playLevelRef.current, (sc / ROUTE_TOTAL) * 100, duration);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Progress for exercise_abandoned (the tracker reports it if the screen is left early).
  useEffect(() => {
    tracker.setProgress(done ? 100 : 0);
  }, [done, tracker]);

  function start() {
    sessionStart.current = Date.now();
    playLevelRef.current = savedLevel;
    setTaskIdx((cur) => pickTask(savedLevel, cur));
    setMistakes(0);
    setOutcome(null);
    reset();
    tracker.start(playLevelRef.current);
    setPhase('play');
  }

  if (!authReady) return null;
  if (!authUser) return <Redirect href="/register" />;
  if (!player) return <Redirect href="/onboarding" />;

  if (phase === 'intro') {
    return (
      <Screen player={player} title="The Route" subtitle="Executive Function" onBack={goBack} headerColor={colors.mint} footer={<PrimaryBtn color={colors.goldBtn} icon={<Ionicons name="play" size={18} color="#fff" />} disabled={!levelReady} onPress={start}>Start</PrimaryBtn>}>
        <Card accent={colors.mint}>
          <View style={styles.introPad}>
            <View style={[styles.introIconCircle, { backgroundColor: `${colors.mint}1A` }]}>
              <Icon name="compass" size={40} color={colors.mint} />
            </View>
            <Text style={styles.introTitle}>The Route</Text>
            <View style={[styles.domainPill, { backgroundColor: colors.mintL }]}>
              <Text style={[styles.domainPillText, { color: colors.goldText }]}>Executive Function</Text>
            </View>
            <Text style={styles.introBody}>Plan the correct route on the map, following all the given rules.</Text>

            <View style={styles.howToBox}>
              {['Read the instructions carefully', 'Tap locations on the map in order', 'Avoid forbidden locations'].map((text, i) => (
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
              <Text style={styles.levelRowValue}>{savedLevel >= 2 ? '5 stops' : 'Up to 4 stops'}</Text>
            </View>
          </View>
        </Card>
      </Screen>
    );
  }

  if (phase === 'play') {
    return (
      <Screen
        player={player}
        title="Plan your route"
        onBack={goBack}
        headerColor={colors.mint}
        scrollToEndKey={msg || null}
        footer={
          // Reset keeps its natural width so "Check my route" stays on one line; with
          // Extra large text the two buttons stack instead of squeezing.
          <View style={{ flexDirection: scale > 1.15 ? 'column-reverse' : 'row', gap: 12 }}>
            <SecondaryBtn
              style={scale > 1.15 ? undefined : { flexGrow: 0, flexShrink: 0, width: 'auto', paddingHorizontal: 18 }}
              icon={<Ionicons name="refresh" size={18} color={colors.navy} />}
              onPress={reset}
            >
              Reset
            </SecondaryBtn>
            {done ? (
              <PrimaryBtn style={scale > 1.15 ? undefined : { flex: 1 }} color={colors.goldBtn} icon={<Ionicons name="arrow-forward" size={18} color="#fff" />} onPress={() => setPhase('complete')}>
                See results
              </PrimaryBtn>
            ) : (
              <PrimaryBtn style={scale > 1.15 ? undefined : { flex: 1 }} color={colors.goldBtn} icon={<Ionicons name="checkmark" size={18} color="#fff" />} disabled={path.length < 2} onPress={check}>
                Check my route
              </PrimaryBtn>
            )}
          </View>
        }
      >
        <Card>
          <View style={styles.pad}>
            <View style={styles.instructionsBox}>
              <Text style={styles.instructionsHeading}>Your instructions:</Text>
              {task.instructions.map((inst, i) => {
                const isForbid = inst.includes('NOT');
                return (
                  <View key={i} style={styles.instructionRow}>
                    <View style={[styles.instructionBadge, { backgroundColor: isForbid ? colors.error : colors.goldText }]}>
                      {isForbid ? <Ionicons name="close" size={14} color="#fff" /> : <Text style={styles.instructionBadgeText}>{i + 1}</Text>}
                    </View>
                    <Text style={[styles.instructionText, { color: isForbid ? colors.errorText : colors.textM, fontWeight: isForbid ? '700' : '500' }]}>{inst}</Text>
                  </View>
                );
              })}
            </View>

            <View style={styles.mapWrap}>
              <Svg
                width="100%"
                height={Math.round((mapLabels.vb.h / mapLabels.vb.w) * 320)}
                viewBox={`${mapLabels.vb.x} ${mapLabels.vb.y} ${mapLabels.vb.w} ${mapLabels.vb.h}`}
              >
                {task.edges.map(([a, b], i) => {
                  const na = task.nodes.find((n) => n.id === a)!;
                  const nb = task.nodes.find((n) => n.id === b)!;
                  const pa = pos(na);
                  const pb = pos(nb);
                  const active = path.includes(a) && path.includes(b) && Math.abs(path.indexOf(a) - path.indexOf(b)) === 1;
                  return <Line key={i} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke={active ? colors.mint : '#BBC9D6'} strokeWidth={active ? 4 : 2} strokeDasharray={active ? undefined : '5,4'} />;
                })}
                {task.nodes.map((n) => {
                  const p = pos(n);
                  const isForbidden = (task.forbidden || []).includes(n.id);
                  const inPath = path.includes(n.id);
                  const isLast = path[path.length - 1] === n.id;
                  const pidx = path.indexOf(n.id);
                  return (
                    <Circle
                      key={n.id}
                      cx={p.x}
                      cy={p.y}
                      r={NODE_R}
                      fill={isForbidden ? '#FDECEA' : inPath ? colors.mintL : '#fff'}
                      stroke={isForbidden ? colors.error : isLast ? colors.mint : inPath ? colors.mint : colors.border}
                      strokeWidth={isLast ? 4 : 2}
                      onPress={() => tap(n.id)}
                    />
                  );
                })}
                {mapLabels.labels.map((lb) => {
                  const isForbidden = (task.forbidden || []).includes(lb.id);
                  return (
                    <SvgText
                      key={`${lb.id}-label`}
                      x={lb.x}
                      y={lb.ys[0]}
                      textAnchor="middle"
                      fontSize={MAP_LABEL_FONT}
                      fontWeight="700"
                      fontFamily={fonts.bodyBold}
                      fill={isForbidden ? colors.errorText : colors.navy}
                      onPress={() => tap(lb.id)}
                    >
                      {lb.lines.map((line, i) => (
                        <TSpan key={i} x={lb.x} y={lb.ys[i]}>
                          {line}
                        </TSpan>
                      ))}
                    </SvgText>
                  );
                })}
                {/* Step-order badges: a filled disc sitting on the node's top-right edge
                    (white outline), instead of bare digits colliding with the node border. */}
                {task.nodes.map((n) => {
                  const pidx = path.indexOf(n.id);
                  if (pidx < 0) return null;
                  const p = pos(n);
                  const bx = p.x + NODE_R * 0.78;
                  const by = p.y - NODE_R * 0.78;
                  return (
                    <G key={`${n.id}-order`} onPress={() => tap(n.id)}>
                      <Circle cx={bx} cy={by} r={BADGE_R} fill={colors.goldBtn} stroke="#fff" strokeWidth={2.5} />
                      <SvgText x={bx} y={by + 5} textAnchor="middle" fontSize={14} fontWeight="800" fontFamily={fonts.bodyBold} fill="#fff">
                        {pidx + 1}
                      </SvgText>
                    </G>
                  );
                })}
              </Svg>
            </View>

            <View style={styles.routeDisplay}>
              <Text style={styles.routeDisplayText}>
                {path.length > 0 ? `Route: ${path.map((id) => task.nodes.find((n) => n.id === id)?.n).join(' → ')}` : 'Tap a location on the map to begin'}
              </Text>
            </View>

            {msg ? (
              <View
                style={[
                  styles.msgBox,
                  {
                    backgroundColor: msgType === 'success' ? colors.successL : msgType === 'error' ? colors.errorL : colors.mintL,
                    borderColor: msgType === 'success' ? colors.success : msgType === 'error' ? colors.error : colors.mint,
                  },
                ]}
              >
                <Text style={[styles.msgText, { color: msgType === 'success' ? colors.tealText : msgType === 'error' ? colors.errorText : colors.goldText }]}>{msg}</Text>
              </View>
            ) : null}
          </View>
        </Card>
      </Screen>
    );
  }

  // complete
  return (
    <Screen
      player={player}
      title="Session Complete"
      onBack={goBack}
      headerColor={colors.mint}
      footer={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <SecondaryBtn style={{ flex: 1 }}
            icon={<Ionicons name="refresh" size={18} color={colors.navy} />}
            onPress={() => {
              tracker.markPlayAgain();
              start();
            }}
          >
            Play again
          </SecondaryBtn>
          <PrimaryBtn style={{ flex: 1 }} color={colors.navy} icon={<Ionicons name="home" size={18} color="#fff" />} onPress={goBack}>
            Dashboard
          </PrimaryBtn>
        </View>
      }
    >
      <Card>
        <View style={[styles.pad, { alignItems: 'center' }]}>
          <View style={{ marginBottom: 14 }}>
            <StarRating stars={Math.max(1, 3 - mistakes)} />
          </View>
          <Text style={styles.completeTitle}>{mistakes === 0 ? `Excellent, ${player.name}` : `Well done, ${player.name}`}</Text>
          <Text style={styles.completeSub}>
            {mistakes === 0 ? 'You planned the correct route on the first try.' : `You found the correct route after ${mistakes} ${mistakes === 1 ? 'retry' : 'retries'}.`}
          </Text>
          <View style={{ alignSelf: 'stretch' }}>
            <LevelNote outcome={outcome} accent={colors.goldText} tint={colors.mintL} />
          </View>
          <View style={[styles.trainedBox, { backgroundColor: colors.mintL, borderColor: `${colors.mint}44` }]}>
            <Text style={styles.trainedText}>
              <Text style={{ fontWeight: '700', color: colors.goldText }}>What you trained: </Text>
              Executive function — planning, sequencing, and following rules, used for errands and organising the day.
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
    levelRow: { width: '100%', borderRadius: radius.sm, paddingHorizontal: 16, paddingVertical: 12, marginBottom: spacing.xl, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
    levelRowLabel: { fontWeight: '600', fontSize: bodyFontSize * scale, fontFamily: fonts.body },
    levelRowValue: { fontWeight: '700', color: colors.navy, fontSize: (bodyFontSize + 1) * scale, fontFamily: fonts.body },
    howToBox: { width: '100%', backgroundColor: colors.bg, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.xl },
    howToRow: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 12 },
    howToBadge: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    howToBadgeText: { fontSize: 18 * scale, fontWeight: '700', fontFamily: fonts.display },
    howToText: { fontSize: bodyFontSize * scale, color: colors.textM, fontWeight: '600', flex: 1, fontFamily: fonts.body },
    footnote: { textAlign: 'center', fontSize: minFontSize * scale, color: colors.textM, marginTop: 14, fontFamily: fonts.body },
    instructionsBox: { backgroundColor: colors.bg, borderRadius: radius.md, padding: spacing.lg, marginBottom: spacing.lg },
    instructionsHeading: { fontWeight: '800', fontSize: (bodyFontSize + 1) * scale, color: colors.navy, marginBottom: 12, fontFamily: fonts.display },
    instructionRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 10 },
    instructionBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
    instructionBadgeText: { fontSize: minFontSize * scale, fontWeight: '700', color: '#fff' },
    instructionText: { fontSize: bodyFontSize * scale, lineHeight: 22 * scale, flex: 1, fontFamily: fonts.body },
    mapWrap: { marginBottom: 14, backgroundColor: colors.bg, borderRadius: 16, padding: 8 },
    routeDisplay: { backgroundColor: colors.bg, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12, minHeight: 48, justifyContent: 'center' },
    routeDisplayText: { fontSize: bodyFontSize * scale, color: colors.textM, textAlign: 'center', fontWeight: '600', fontFamily: fonts.body },
    msgBox: { borderRadius: radius.md, padding: spacing.lg, borderWidth: 2 },
    msgText: { fontSize: (bodyFontSize + 1) * scale, textAlign: 'center', fontWeight: '700', lineHeight: 24 * scale, fontFamily: fonts.body },
    completeTitle: { fontFamily: fonts.display, fontWeight: '800', fontSize: 24 * scale, color: colors.navy, marginBottom: 6, textAlign: 'center' },
    completeSub: { fontSize: (bodyFontSize + 1) * scale, color: colors.textM, marginBottom: spacing.xl, textAlign: 'center', fontFamily: fonts.body },
    trainedBox: { borderRadius: radius.md, padding: spacing.lg, borderWidth: 1, width: '100%' },
    trainedText: { fontSize: bodyFontSize * scale, color: colors.textM, lineHeight: 24 * scale, fontFamily: fonts.body, textAlign: 'left' },
  });
}
