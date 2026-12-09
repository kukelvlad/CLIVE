import { Children, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

export interface TileGridProps {
  /** Number of columns. Every tile gets exactly the same width, including on a short last row. */
  cols: number;
  gap?: number;
  /** If set, uses fewer columns when tiles would get narrower than this (e.g. Extra large text). */
  minTileWidth?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Equal-width tile grid. Replaces the `width: '30%' + flexGrow: 1` pattern,
 * which stretched the tiles of an incomplete last row (e.g. 2 of 3) to fill
 * the whole width. Measures its own width and gives each tile a fixed width.
 */
export function TileGrid({ cols, gap = 10, minTileWidth, children, style }: TileGridProps) {
  const [width, setWidth] = useState(0);
  const items = Children.toArray(children);
  const fit = minTileWidth && width > 0 ? Math.max(1, Math.floor((width + gap) / (minTileWidth + gap))) : cols;
  const n = Math.min(cols, fit);
  const tileW = width > 0 ? Math.floor((width - gap * (n - 1)) / n) : 0;

  function onLayout(e: LayoutChangeEvent) {
    const w = e.nativeEvent.layout.width;
    setWidth((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
  }

  return (
    <View style={[styles.grid, { gap }, style]} onLayout={onLayout}>
      {width > 0
        ? items.map((child, i) => (
            <View key={i} style={{ width: tileW }}>
              {child}
            </View>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
