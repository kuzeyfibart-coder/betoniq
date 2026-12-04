import { colors } from '@betoniq/shared';
import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

/**
 * Big heading in the brand cyan. (Kept under the old name so every title call site stays the same;
 * the lime outline was dropped by design.)
 */
export function OutlineText({
  children,
  style,
  numberOfLines,
  fill = colors.amber500,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  stroke?: number;
  numberOfLines?: number;
  fill?: string;
  outline?: string;
}) {
  return (
    <Text numberOfLines={numberOfLines} style={[style, { color: fill, letterSpacing: 0.2 }]}>
      {children}
    </Text>
  );
}
