/**
 * CLIVE design tokens — ported 1:1 from the web app's `T`/`MOTION` objects
 * (index.html, top-level constants). Source of truth is
 * design/CLIVE_Master_Design_Specification.md — this file must not drift
 * from the web version without updating both.
 */

export const colors = {
  navy: '#214A57',
  navyL: '#2C5A69',
  teal: '#6D8A73',
  tealL: '#EEF2EA',
  mint: '#C5A26C',
  mintL: '#FBF3E6',
  gold: '#C5A26C',
  goldL: '#FBF3E6',
  bg: '#F8F5EF',
  surface: '#FFFCF8',
  text: '#1F2A32',
  textM: '#5E6973',
  /**
   * Decorative-only — ~2.8–3.0:1 against bg/surface, below the 4.5:1 body-text
   * minimum. Never use for text that must be read (captions, labels, hints);
   * use `textM` instead. Kept for non-text decoration only (e.g. dividers).
   */
  textS: '#8B949D',
  border: '#DDD4C8',
  borderLight: '#ECE4D8',
  error: '#C56A62',
  errorL: '#F8EBE9',
  success: '#5E8F66',
  successL: '#EAF0E9',
  warning: '#D0A24A',
  info: '#6B92C7',
  focus: '#8AB9FF',
  disabled: '#B8C0C8',
  /**
   * 55+ accessibility fixes (Этап A): the brand gold/teal accent colors read
   * fine as fills/stripes/backgrounds but fail WCAG AA (~2.2–3.5:1) as text on
   * bg/surface. These are darker text-safe variants of the same hue, ≥4.5:1
   * against both `bg` and `surface`. Use for any text drawn in the accent
   * color (domain labels, streak numbers, links) — keep `gold`/`teal` for
   * fills, stripes, and borders where contrast against bg/surface doesn't apply.
   */
  goldText: '#7A5D33', // ~5.6:1 on bg, ~6.0:1 on surface (vs gold's ~2.2:1/2.3:1)
  tealText: '#4F6B55', // ~5.4:1 on bg, ~5.8:1 on surface (vs teal's ~3.5:1/3.7:1)
  /** Text color for disabled buttons — white-on-disabled was ~1.8:1; navy-on-disabled is ~5.2:1. */
  disabledText: '#214A57',
  /**
   * Button fills for gold/teal primary buttons (55+ / WCAG AA). White label on
   * brand `gold`/`mint` (#C5A26C) was ~2.4:1 and on `teal` (#6D8A73) ~3.8:1.
   * Same hues, darkened (lightness only): goldBtn white 4.9:1, tealBtn white 5.0:1.
   * Keep `gold`/`teal` for stripes, borders, tints and decoration.
   */
  goldBtn: '#8C6B37',
  tealBtn: '#5D7562',
  /**
   * Darker red for red *text* on light backgrounds ("Delete my account") and for
   * red button fills with a white label. `error` (#C56A62) text on surface is ~3.7:1;
   * errorText is ~4.9:1 on surface, ~4.7:1 on bg, and white on it is ~5.05:1.
   */
  errorText: '#B74D44',
} as const;

/** Border-radius scale. */
export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 40,
  full: 999,
} as const;

/**
 * Elevation, expressed as RN shadow props (iOS: shadow*, Android: elevation).
 * Web used CSS box-shadow strings — these are the closest RN equivalents,
 * tuned against the same navy-tinted shadow color.
 */
export const elevation = {
  1: {
    shadowColor: colors.navy,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  2: {
    shadowColor: colors.navy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 6,
  },
  3: {
    shadowColor: colors.navy,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.14,
    shadowRadius: 48,
    elevation: 12,
  },
} as const;

/** Motion timings (ms) and easing curves — calm, predictable, no bounce/elastic. */
export const motion = {
  instant: 100,
  fast: 150,
  normal: 250,
  slow: 400,
  extended: 600,
  max: 800,
  easeOut: [0.16, 1, 0.3, 1] as const, // cubic-bezier, for Reanimated Easing.bezier(...)
  easeInOut: 'ease-in-out',
  linear: 'linear',
} as const;

/**
 * Typography. Fraunces is a variable serif loaded as static weights via
 * expo-font (no variable-font axis support needed for the weights we use).
 * Atkinson Hyperlegible is the accessible body/UI font — same choice as web,
 * important for the 55+ audience (low-vision legibility).
 */
export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
  body: 'AtkinsonHyperlegible_400Regular',
  bodyBold: 'AtkinsonHyperlegible_700Bold',
  bodyItalic: 'AtkinsonHyperlegible_400Regular_Italic',
} as const;

/** Minimum touch target size (accessibility requirement, same as web: 56×56). */
export const touchTarget = 56;

/**
 * Smallest allowed font size anywhere in the app (55+ readability floor).
 * Ported from the inventory audit (inventory-ru.md §4.1): web had captions
 * down to ~7.5px (The Route map labels) and 11–13px (domain labels, chart
 * day labels) — all below this floor and all fixed when porting to native.
 */
export const minFontSize = 14;
/** Recommended minimum for primary/body copy (not just the absolute floor above). */
export const bodyFontSize = 17;

/**
 * Settings → Text size scale (Normal/Large/Extra large), ported 1:1 from web's
 * `TEXT_SIZES` (18/20/23px root size → relative scale here since RN has no
 * document-root rem). Wiring this into a live Settings toggle is Этап B;
 * these tokens exist now so screens built in Этап A can already multiply
 * their font sizes by `textScale[...]` instead of hardcoding px values that
 * would need revisiting later.
 */
export const textScale = {
  normal: 1,
  large: 20 / 18,
  xlarge: 23 / 18,
} as const;
export type TextSizeId = keyof typeof textScale;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
} as const;
