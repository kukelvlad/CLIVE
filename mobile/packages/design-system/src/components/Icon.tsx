import Svg, { Path } from 'react-native-svg';

/**
 * Subset of web's `ICON_PATHS` (index.html) needed by screens ported so far
 * (Onboarding, StarRating, Shopping List, Number Chain). Add more entries
 * here as later screens port — keep the `d` values byte-for-byte identical
 * to web so the glyphs stay visually identical across platforms.
 */
const ICON_PATHS: Record<string, string> = {
  person: 'M12 12.5a4.5 4.5 0 100-9 4.5 4.5 0 000 9zm0 1.8c-4.4 0-8 2.3-8 5.2v1.3a1 1 0 001 1h14a1 1 0 001-1v-1.3c0-2.9-3.6-5.2-8-5.2z',
  alert: 'M12,2a10,10 0 1,0 0,20a10,10 0 1,0 0,-20 M10.9,6.5h2.2v9h-2.2z M10.9,17.3h2.2v2.2h-2.2z',
  cart: 'M2.5 3.5h2.3l.7 3 1.4 7.3a2 2 0 002 1.6h7.7a2 2 0 001.9-1.5l1.6-6a1 1 0 00-1-1.3H6.2M8.7 19.8a1.4 1.4 0 100-2.8 1.4 1.4 0 000 2.8zM16.2 19.8a1.4 1.4 0 100-2.8 1.4 1.4 0 000 2.8z',
  numbers: 'M4 9h4v6H4zM10 9h4v6h-4zM16 9h4v6h-4z',
  star: 'M12 2.5l2.6 5.9 6.4.6-4.9 4.3 1.5 6.4L12 16.4 6.4 19.7l1.5-6.4-4.9-4.3 6.4-.6z',
  // exercise category glyphs (intro-screen icon circles for the remaining 4 games)
  flashlight: 'M9.3 2h5.4l1 3.2L14 6.7v4.6l1.7 2.3v6.6a1.8 1.8 0 01-1.8 1.8h-3.8a1.8 1.8 0 01-1.8-1.8v-6.6L10 11.3V6.7L8.3 5.2z',
  notebook: 'M3 5.6C5.3 4.3 8.4 4 12 5.3c3.6-1.3 6.7-1 9 .3v13.1c-2.3-1.3-5.4-1.6-9-.3-3.6-1.3-6.7-1-9 .3zM12 5.3v13.1',
  palette: 'M12 3C6.9 3 2.8 6.9 2.8 11.7c0 3.6 2.8 5 5 5h1.4a1.6 1.6 0 011.6 1.6c0 .5-.2.9-.5 1.3-.4.5-.1 1.4 1 1.4 5.6 0 9.9-4.4 9.9-9.6C21.2 6.7 17.1 3 12 3zM7 11a1.4 1.4 0 110-2.8A1.4 1.4 0 017 11zm3.4-4a1.4 1.4 0 110-2.8 1.4 1.4 0 010 2.8zm5.2 0a1.4 1.4 0 110-2.8 1.4 1.4 0 010 2.8zm3.4 4a1.4 1.4 0 110-2.8 1.4 1.4 0 010 2.8z',
  compass: 'M12 2.5a9.5 9.5 0 100 19 9.5 9.5 0 000-19zm3.3 5.9l-2.1 5.4-5.4 2.1 2.1-5.4z',
  mind: 'M12 3a4.2 4.2 0 00-4 5.6A4.6 4.6 0 006 13a4.6 4.6 0 004.5 4.6v2.4a1.5 1.5 0 003 0v-2.4A4.6 4.6 0 0018 13a4.6 4.6 0 00-2-3.8A4.2 4.2 0 0012 3zM9 12a1 1 0 112 0 1 1 0 01-2 0zm4 0a1 1 0 112 0 1 1 0 01-2 0z',
  // "Find the Odd One" colour-discrimination sets (same icon, odd one is a different colour)
  circle: 'M4,12a8,8 0 1,0 16,0a8,8 0 1,0 -16,0',
  square: 'M6 5h12a1 1 0 011 1v12a1 1 0 01-1 1H6a1 1 0 01-1-1V6a1 1 0 011-1z',
  heart: 'M12 20.3l-1.4-1.3C5.7 14.6 3 12.1 3 9.1 3 6.6 5 4.6 7.5 4.6c1.4 0 2.8.7 3.6 1.7a4.9 4.9 0 013.6-1.7C17.2 4.6 19 6.6 19 9.1c0 3-2.7 5.5-7.6 9.9z',
  fish: 'M3.5 12.4c3-3.6 7.6-5.6 12.3-4.3l3.4-2.3v9l-3.4-2.3c-4.7 1.3-9.3-.7-12.3-4.1zM16.3 11.6a.9.9 0 100-1.8.9.9 0 000 1.8z',
  note: 'M14.3 4v11h1.4V4z M10.7,16.5a2.3,2.3 0 1,0 4.6,0a2.3,2.3 0 1,0 -4.6,0 M15.7 4h3.3v3.2l-3.3-1z',
};

export type IconName = keyof typeof ICON_PATHS;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
}

/** Ported 1:1 from web `Icon` (SVG paths, currentColor-driven fills). */
export function Icon({ name, size = 28, color = '#000' }: IconProps) {
  const d = ICON_PATHS[name];
  if (!d) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d={d} fillRule="evenodd" clipRule="evenodd" />
    </Svg>
  );
}
