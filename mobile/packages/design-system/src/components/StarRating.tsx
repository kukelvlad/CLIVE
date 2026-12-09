import { StyleSheet, View } from 'react-native';

import { colors } from '../tokens';
import { Icon } from './Icon';

export interface StarRatingProps {
  stars: number;
  size?: number;
}

/** 3-star result indicator. Ported 1:1 from web `StarRating`. */
export function StarRating({ stars, size = 32 }: StarRatingProps) {
  return (
    <View style={styles.row}>
      {[1, 2, 3].map((i) => (
        <Icon key={i} name="star" size={size} color={i <= stars ? colors.mint : colors.border} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
  },
});
