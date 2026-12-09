import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { colors, elevation, fonts, radius, touchTarget } from '../tokens';
import { useReduceMotion, useTextScale } from '../textScale';

export interface PrimaryBtnProps {
  children: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  color?: string;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Full-width primary action button. Ported 1:1 from web `PrimaryBtn`
 * (min 64px height, 32px horizontal padding, scale(0.98) press feedback).
 */
export function PrimaryBtn({ children, onPress, disabled, color, icon, style }: PrimaryBtnProps) {
  const [pressed, setPressed] = useState(false);
  const scale = useTextScale();
  const reduceMotion = useReduceMotion();
  const bg = disabled ? colors.disabled : color || colors.navy;
  // White-on-disabled-grey was ~1.8:1 (inventory-ru.md §4.2) — navy text on the
  // same grey is ~5.2:1, so disabled buttons stay readable instead of just dim.
  const labelColor = disabled ? colors.disabledText : '#fff';

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={[
        styles.base,
        {
          backgroundColor: bg,
          // No extra opacity when disabled: it faded navy-on-grey (~5.2:1) down to ~2.5:1.
          opacity: 1,
          transform: [{ scale: !reduceMotion && pressed && !disabled ? 0.98 : 1 }],
        },
        !disabled && elevation[1],
        style,
      ]}
    >
      {icon}
      <Text style={[styles.label, { color: labelColor, fontSize: 17 * scale }]}>{children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    width: '100%',
    // In a row (side-by-side footer buttons) a fixed 100% width overflows to the right,
    // so allow shrinking and let flex share the row equally.
    flexShrink: 1,
    minWidth: 0,
    minHeight: touchTarget + 8, // 64
    paddingHorizontal: 20,
    borderRadius: radius.xl,
  },
  label: {
    fontWeight: '600',
    fontFamily: fonts.body,
  },
});
