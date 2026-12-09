import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, minFontSize } from '../tokens';
import { useTextScale } from '../textScale';

export interface TimerBarProps {
  /** Remaining time as a 0–1 fraction of the round's total duration. */
  fraction: number;
  label?: string;
}

/** Large animated progress bar, colour-coded by urgency. Ported 1:1 from web `TimerBar`. */
export function TimerBar({ fraction, label }: TimerBarProps) {
  const scale = useTextScale();
  const color = fraction > 0.5 ? colors.teal : fraction > 0.25 ? colors.gold : '#C0392B';
  return (
    <View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(0, Math.min(1, fraction)) * 100}%`, backgroundColor: color }]} />
      </View>
      {label ? <Text style={[styles.label, { fontSize: minFontSize * scale }]}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 14,
    backgroundColor: '#DDE8EE',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 6,
  },
  fill: {
    height: '100%',
    borderRadius: 8,
  },
  label: {
    textAlign: 'right',
    fontSize: minFontSize,
    color: colors.textM,
    fontWeight: '600',
    fontFamily: fonts.body,
  },
});
