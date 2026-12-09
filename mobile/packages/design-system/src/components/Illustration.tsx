import { Image, type ImageSourcePropType, type StyleProp, type ImageStyle } from 'react-native';

export interface IllustrationProps {
  /** Already-`require()`d asset — the asset map itself lives in the app (apps/app/src/lib/illustrations.ts)
   * because Metro needs static `require()` calls resolved relative to where the assets live. */
  source: ImageSourcePropType;
  size?: number;
  style?: StyleProp<ImageStyle>;
}

/** Hand-painted illustration (warm gouache/watercolor style). Ported 1:1 from web `Illustration`. */
export function Illustration({ source, size = 48, style }: IllustrationProps) {
  return <Image source={source} style={[{ width: size, height: size, resizeMode: 'contain' }, style]} />;
}
