import { bodyFontSize, colors, fonts, minFontSize, radius, spacing, useTextScale } from '@clive/design-system';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import type { LevelOutcome } from './progress';

/** Session-complete note: which level was played and where the next session starts. */
export function LevelNote({ outcome, accent = colors.tealText, tint = colors.tealL }: { outcome: LevelOutcome | null; accent?: string; tint?: string }) {
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);
  if (!outcome) return null;
  const { played, next, max } = outcome;
  let title: string;
  let body: string;
  let icon: 'trending-up' | 'trending-down' | 'ribbon' | 'remove' = 'remove';
  if (next > played) {
    title = `Level up! Next time: Level ${next}`;
    body = 'Two strong sessions in a row — the next one will be a little harder.';
    icon = 'trending-up';
  } else if (next < played) {
    title = `Next time: Level ${next}`;
    body = "We'll make the next session a little easier. Every session still counts.";
    icon = 'trending-down';
  } else if (played >= max) {
    title = `Top level: ${max} of ${max}`;
    body = 'You are at the highest level of this exercise. Keep it up!';
    icon = 'ribbon';
  } else {
    title = `You played Level ${played} of ${max}`;
    body = 'Score 90% or more twice in a row to move up a level.';
  }
  return (
    <View style={[styles.note, { backgroundColor: tint, borderColor: `${accent}55` }]} accessible accessibilityLabel={`${title}. ${body}`}>
      <Ionicons name={icon} size={22} color={accent} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.noteTitle, { color: accent }]}>{title}</Text>
        <Text style={styles.noteBody}>{body}</Text>
      </View>
    </View>
  );
}

/** Small level pill for game cards / intros, e.g. "Level 3". */
export function LevelPill({ level, color = colors.navy, bg = colors.bg }: { level: number; color?: string; bg?: string }) {
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color }]}>Level {level}</Text>
    </View>
  );
}

/** Level after each session as a step line. Y axis = level 1..max, X = sessions in order. */
export function LevelChart({ levels, max, color = colors.teal, label }: { levels: number[]; max: number; color?: string; label: string }) {
  const scale = useTextScale();
  const [w, setW] = useState(0);
  const h = 84;
  const padL = 22;
  const padR = 10;
  const padT = 10;
  const padB = 12;
  const pts = levels.slice(-20);
  const y = (lvl: number) => padT + (h - padT - padB) * (1 - (Math.max(1, Math.min(max, lvl)) - 1) / Math.max(1, max - 1));
  const x = (i: number) => (pts.length <= 1 ? padL + (w - padL - padR) / 2 : padL + ((w - padL - padR) * i) / (pts.length - 1));
  let poly = '';
  pts.forEach((lvl, i) => {
    if (i > 0) poly += `${x(i)},${y(pts[i - 1])} `;
    poly += `${x(i)},${y(lvl)} `;
  });
  const fs = Math.round(minFontSize * scale);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h }} accessible accessibilityRole="image" accessibilityLabel={label}>
      {w > 0 ? (
        <Svg width={w} height={h}>
          {Array.from({ length: max }, (_, i) => i + 1).map((lvl) => (
            <Line key={lvl} x1={padL} x2={w - padR} y1={y(lvl)} y2={y(lvl)} stroke={colors.borderLight} strokeWidth={1} />
          ))}
          <SvgText x={2} y={y(max) + fs / 3} fontSize={fs} fill={colors.textM}>
            {String(max)}
          </SvgText>
          <SvgText x={2} y={y(1) + fs / 3} fontSize={fs} fill={colors.textM}>
            1
          </SvgText>
          {pts.length > 1 ? <Polyline points={poly.trim()} fill="none" stroke={color} strokeWidth={3} strokeLinejoin="round" /> : null}
          {pts.length ? <Circle cx={x(pts.length - 1)} cy={y(pts[pts.length - 1])} r={5} fill={color} /> : null}
        </Svg>
      ) : null}
    </View>
  );
}

function makeStyles(scale: number) {
  return StyleSheet.create({
    note: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', borderRadius: radius.md, borderWidth: 1, padding: spacing.lg, marginBottom: spacing.lg },
    noteTitle: { fontFamily: fonts.display, fontWeight: '700', fontSize: (bodyFontSize + 1) * scale, marginBottom: 4 },
    noteBody: { fontFamily: fonts.body, fontSize: bodyFontSize * scale, color: colors.textM, lineHeight: 23 * scale },
    pill: { alignSelf: 'flex-start', borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 3, marginTop: 6 },
    pillText: { fontFamily: fonts.body, fontWeight: '700', fontSize: minFontSize * scale },
  });
}
