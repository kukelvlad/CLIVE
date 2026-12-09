import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../tokens';
import { useTextScale } from '../textScale';

export interface ResultHeaderProps {
  correct: number;
  total: number;
}

/** Big checkmark + message + score pill. Ported 1:1 from web `ResultHeader`. */
export function ResultHeader({ correct, total }: ResultHeaderProps) {
  const scale = useTextScale();
  const pct = Math.round((correct / total) * 100);
  // Headline and icon follow the score — a 0% round is not praised and gets no checkmark.
  const [msg, color, icon] =
    pct === 100
      ? (['Excellent accuracy', colors.success, 'checkmark'] as const)
      : pct >= 70
        ? (['Well done', colors.tealText, 'checkmark'] as const)
        : pct >= 40
          ? (['Good effort', colors.goldText, 'thumbs-up'] as const)
          : (['Keep practising', colors.goldText, 'refresh'] as const);

  return (
    <View style={styles.wrap}>
      <View style={[styles.badge, { backgroundColor: color }]}>
        <Ionicons name={icon} size={30} color="#fff" />
      </View>
      <Text style={[styles.msg, { color, fontSize: 28 * scale }]}>{msg}</Text>
      <View style={[styles.pill, { backgroundColor: color }]}>
        <Text style={[styles.pillText, { fontSize: 20 * scale }]}>
          {correct}/{total} correct — {pct}%
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    marginBottom: 24,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  msg: {
    fontSize: 28,
    fontWeight: '800',
    fontFamily: fonts.display,
    marginBottom: 6,
    textAlign: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 100,
    paddingHorizontal: 24,
    paddingVertical: 8,
  },
  pillText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
    fontFamily: fonts.display,
  },
});
