import { StyleSheet, View } from 'react-native';

import { colors } from '../tokens';

export interface RoundDotsProps {
  total: number;
  current: number;
  correct?: ('yes' | 'no' | undefined)[];
}

/** Step-dot round indicator. Ported 1:1 from web `RoundDots`. */
export function RoundDots({ total, current, correct = [] }: RoundDotsProps) {
  return (
    <View style={styles.row}>
      {Array.from({ length: total }).map((_, i) => {
        const bg =
          correct[i] === 'yes' ? colors.success : correct[i] === 'no' ? colors.error : i === current ? colors.teal : '#BDD3DD';
        return <View key={i} style={[styles.dot, { backgroundColor: bg }]} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginBottom: 4,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
});
