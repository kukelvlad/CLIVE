import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, elevation, fonts, minFontSize, radius, touchTarget } from '../tokens';
import { useTextScale } from '../textScale';

export interface ScreenPlayer {
  name?: string;
}

export interface ScreenProps {
  player: ScreenPlayer;
  title: ReactNode;
  subtitle?: string;
  onBack: () => void;
  children: ReactNode;
  headerColor?: string;
  backLabel?: string;
  /**
   * Sticky action footer, rendered as a flex sibling to the scrollable
   * content (not inside it) — the same fix applied on web so that
   * round/session-complete action buttons never require scrolling to reach,
   * no matter how tall the content above them is.
   */
  footer?: ReactNode;
  /**
   * When this value changes (and is not null/undefined/false), the content
   * scrolls to the bottom — used so feedback/result cards that appear below a
   * grid or map are brought into view instead of staying under the fold.
   */
  scrollToEndKey?: string | number | boolean | null;
}

/** Content further below than this (dp) counts as "more below" and shows the hint pill. */
const MORE_THRESHOLD = 24;
/** Bottom padding of the scroll content (leaves room for the pill). */
const BODY_PAD_BOTTOM = 80;

/**
 * Screen wrapper: sticky header with back button + title + player avatar,
 * scrollable content area, optional sticky footer. Ported 1:1 from web
 * `Screen` (see index.html) — geometry and behavior match; RN uses
 * View/Text/StyleSheet instead of div/span/inline-style.
 */
export function Screen({
  player,
  title,
  subtitle,
  onBack,
  children,
  headerColor,
  backLabel,
  footer,
  scrollToEndKey,
}: ScreenProps) {
  const accent = headerColor || colors.navy;
  // Brand gold/teal fail 4.5:1 as text — use their text-safe variants for the subtitle and avatar letter.
  const accentText =
    accent === colors.mint || accent === colors.gold
      ? colors.goldText
      : accent === colors.teal
        ? colors.tealText
        : accent;
  const initial = (player.name || '?').trim()[0]?.toUpperCase() ?? '?';
  const scale = useTextScale();
  const scrollRef = useRef<ScrollView>(null);
  // Measurements live in refs; only the derived boolean is state, so scrolling
  // doesn't re-render the whole screen on every frame (matters on low-end phones).
  const viewH = useRef(0);
  const contentH = useRef(0);
  const offsetY = useRef(0);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);
  const pendingScrollToEnd = useRef(false);

  // "More below" affordance: on short phones (or with Extra large text) content
  // can continue under the fold or under the sticky footer — make that obvious.
  function recompute() {
    const more =
      viewH.current > 0 && contentH.current - (BODY_PAD_BOTTOM - 20) - (offsetY.current + viewH.current) > MORE_THRESHOLD;
    setHasMoreBelow((prev) => (prev === more ? prev : more));
  }

  useEffect(() => {
    if (scrollToEndKey === undefined || scrollToEndKey === null || scrollToEndKey === false) return;
    pendingScrollToEnd.current = true;
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
    return () => clearTimeout(t);
  }, [scrollToEndKey]);

  function onContentSizeChange(_w: number, h: number) {
    contentH.current = h;
    recompute();
    if (pendingScrollToEnd.current) {
      pendingScrollToEnd.current = false;
      scrollRef.current?.scrollToEnd({ animated: true });
    }
  }
  function onLayout(e: LayoutChangeEvent) {
    viewH.current = e.nativeEvent.layout.height;
    recompute();
  }
  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    offsetY.current = e.nativeEvent.contentOffset.y;
    recompute();
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      {/* Header — sticky top app bar */}
      <View style={[styles.header, elevation[1]]}>
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={`Back to ${backLabel || 'menu'}`}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={22 * scale} color={colors.navy} />
          <Text style={[styles.backLabel, { fontSize: 17 * scale }]}>{backLabel || 'Menu'}</Text>
        </Pressable>

        <View style={styles.titleBlock}>
          {/* No numberOfLines: long titles wrap instead of being cut with "…" */}
          <Text style={[styles.title, { fontSize: 17 * scale, lineHeight: 22 * scale }]} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: accentText, fontSize: minFontSize * scale }]}>{subtitle}</Text>
          ) : null}
        </View>

        <View style={styles.avatarWrap}>
          <View style={[styles.avatar, { backgroundColor: `${accent}22` }]}>
            <Text style={[styles.avatarLabel, { color: accentText }]}>{initial}</Text>
          </View>
        </View>
      </View>

      {/* Scrollable content — footer sits outside this ScrollView on purpose */}
      <View style={styles.bodyWrap}>
        <ScrollView
          ref={scrollRef}
          style={styles.bodyScroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator
          persistentScrollbar
          onLayout={onLayout}
          onContentSizeChange={onContentSizeChange}
          onScroll={onScroll}
          scrollEventThrottle={32}
        >
          {children}
        </ScrollView>

        {hasMoreBelow ? (
          <View style={styles.moreWrap} pointerEvents="box-none">
            <Pressable
              onPress={() => scrollRef.current?.scrollToEnd({ animated: true })}
              accessibilityRole="button"
              accessibilityLabel="Scroll down to see more"
              style={[styles.morePill, elevation[2]]}
            >
              <Text style={[styles.moreLabel, { fontSize: 16 * scale }]}>More below</Text>
              <Ionicons name="chevron-down" size={20} color={colors.navy} />
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Sticky footer — outside the scrollable area on purpose */}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    minHeight: touchTarget,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backBtn: {
    minWidth: touchTarget,
    minHeight: touchTarget,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  backLabel: {
    fontSize: 17,
    fontWeight: '600',
    fontFamily: fonts.body,
    color: colors.navy,
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  title: {
    color: colors.navy,
    fontWeight: '600',
    fontSize: 17,
    fontFamily: fonts.display,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: minFontSize,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 2,
    textAlign: 'center',
  },
  avatarWrap: {
    minWidth: touchTarget,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLabel: {
    fontWeight: '700',
    fontSize: 14,
    fontFamily: fonts.display,
  },
  bodyWrap: {
    flex: 1,
    width: '100%',
  },
  bodyScroll: {
    flex: 1,
    width: '100%',
  },
  moreWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 10,
    alignItems: 'center',
  },
  morePill: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 22,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  moreLabel: {
    color: colors.navy,
    fontWeight: '700',
    fontFamily: fonts.bodyBold,
  },
  body: {
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 18,
    // Room for the "More below" pill so the last line is never hidden under it.
    paddingBottom: BODY_PAD_BOTTOM,
  },
  footer: {
    flexShrink: 0,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
