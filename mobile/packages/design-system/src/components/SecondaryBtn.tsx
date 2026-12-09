import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fonts, radius, touchTarget } from '../tokens';
import { useReduceMotion, useTextScale } from '../textScale';

export interface SecondaryBtnProps {
  children: ReactNode;
  onPress?: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Outlined secondary button. Ported 1:1 from web `SecondaryBtn`. */
export function SecondaryBtn({ children, onPress, icon, disabled, style }: SecondaryBtnProps) {
  const [pressed, setPressed] = useState(false);
  const scale = useTextScale();
  const reduceMotion = useReduceMotion();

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
          backgroundColor: pressed && !disabled ? colors.tealL : colors.surface,
          opacity: disabled ? 0.65 : 1,
          transform: [{ scale: !reduceMotion && pressed && !disabled ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {icon}
      <Text style={[styles.label, { fontSize: 16 * scale }]}>{children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
    // In a row (side-by-side footer buttons) a fixed 100% width overflows to the right,
    // so allow shrinking and let flex share the row equally.
    flexShrink: 1,
    minWidth: 0,
    minHeight: touchTarget + 8, // 64
    paddingHorizontal: 20,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  label: {
    color: colors.navy,
    fontWeight: '600',
    fontFamily: fonts.body,
  },
});
