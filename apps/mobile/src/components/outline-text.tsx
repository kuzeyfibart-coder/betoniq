import { colors, semantic } from '@betoniq/shared';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

const SQRT_HALF = Math.SQRT1_2;
const DIRECTIONS: [number, number][] = [
  [1, 0],
  [SQRT_HALF, SQRT_HALF],
  [0, 1],
  [-SQRT_HALF, SQRT_HALF],
  [-1, 0],
  [-SQRT_HALF, -SQRT_HALF],
  [0, -1],
  [SQRT_HALF, -SQRT_HALF],
];

/**
 * Big heading: cyan fill with a lime outline (brand look). React Native has no text stroke,
 * so the outline is drawn by stacking copies of the text around the cyan one. Use for large
 * titles only (about 20 pt and up); small text stays plain.
 */
export function OutlineText({
  children,
  style,
  stroke,
  numberOfLines,
  fill = colors.amber500,
  outline = semantic.highlight,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  /** Outline width in px; default scales with the font size. */
  stroke?: number;
  numberOfLines?: number;
  fill?: string;
  outline?: string;
}) {
  const flat = StyleSheet.flatten(style) ?? {};
  const size = typeof flat.fontSize === 'number' ? flat.fontSize : 22;
  const w = stroke ?? Math.max(1.2, Math.min(1.8, size / 17));
  const base: TextStyle = { ...flat, letterSpacing: flat.letterSpacing ?? 0.2 };
  return (
    <View>
      {DIRECTIONS.map(([dx, dy], i) => (
        <Text
          key={i}
          numberOfLines={numberOfLines}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[base, styles.layer, { color: outline, left: dx * w, right: -dx * w, top: dy * w }]}
        >
          {children}
        </Text>
      ))}
      <Text numberOfLines={numberOfLines} style={[base, { color: fill }]}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute' },
});
