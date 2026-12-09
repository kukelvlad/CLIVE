import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius } from '../tokens';
import { useTextScale } from '../textScale';

export interface NumpadProps {
  onDigit: (n: number) => void;
  onDelete: () => void;
  /** Accent color for the key background tint (web used `mintL`/`tealL` per game). */
  tint?: string;
  disabled?: boolean;
}

/**
 * Large on-screen numeric keypad (0–9 + delete), ported from web's Number
 * Chain keypad. Web rendered the delete key as a literal "⌫ Delete" glyph
 * which browsers/OSes render inconsistently (inventory-ru.md §4.6 — shows as
 * a boxed cross on some renderers); this uses a real vector icon
 * (`@expo/vector-icons` "backspace-outline") instead, so it always renders
 * the same glyph. Every key is ≥56×56 (accessibility touch-target floor).
 */
export function Numpad({ onDigit, onDelete, tint = colors.mintL, disabled }: NumpadProps) {
  const scale = useTextScale();
  const rows = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
  ];

  return (
    <View>
      {rows.map((row, i) => (
        <View key={i} style={styles.row3}>
          {row.map((n) => (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={String(n)}
              disabled={disabled}
              onPress={() => onDigit(n)}
              style={[styles.key, { backgroundColor: tint, opacity: disabled ? 0.5 : 1 }]}
            >
              <Text style={[styles.keyLabel, { fontSize: 26 * scale }]}>{n}</Text>
            </Pressable>
          ))}
        </View>
      ))}
      <View style={styles.row2}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="0"
          disabled={disabled}
          onPress={() => onDigit(0)}
          style={[styles.key, { backgroundColor: tint, opacity: disabled ? 0.5 : 1 }]}
        >
          <Text style={[styles.keyLabel, { fontSize: 26 * scale }]}>0</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete last digit"
          disabled={disabled}
          onPress={onDelete}
          style={[styles.key, styles.deleteKey, { opacity: disabled ? 0.5 : 1 }]}
        >
          <Ionicons name="backspace-outline" size={26} color={colors.error} />
          <Text style={[styles.deleteLabel, { fontSize: 16 * scale }]}>Delete</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row3: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  row2: {
    flexDirection: 'row',
    gap: 12,
  },
  key: {
    flex: 1,
    height: 66,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 2.5,
    borderColor: colors.border,
  },
  keyLabel: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.navy,
    fontFamily: fonts.display,
  },
  deleteKey: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: colors.errorL,
    borderColor: `${colors.error}44`,
  },
  deleteLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.error,
    fontFamily: fonts.display,
  },
});
