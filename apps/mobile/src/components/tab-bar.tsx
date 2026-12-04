import { colors, fonts, semantic, spacing } from '@betoniq/shared';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type GlyphProps = { color: string; size: number };

/** Filled-duotone glyphs for the four tabs (24 px grid). */
const GLYPHS: Record<string, (p: GlyphProps) => React.ReactNode> = {
  index: ({ color, size }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round">
      <Rect x="3" y="3" width="8" height="8" rx="2" fill={color} fillOpacity={0.25} />
      <Rect x="13" y="3" width="8" height="5" rx="1.6" />
      <Rect x="13" y="10" width="8" height="11" rx="2" fill={color} fillOpacity={0.25} />
      <Rect x="3" y="13" width="8" height="8" rx="2" />
    </Svg>
  ),
  sample: ({ color, size }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M10 3h4M10.5 3v6L5 18.4A2 2 0 0 0 6.7 21.5h10.6A2 2 0 0 0 19 18.4L13.5 9V3" />
      <Path d="M7.4 15.2h9.2l2.1 3.6a1 1 0 0 1-.9 1.7H6.2a1 1 0 0 1-.9-1.7Z" fill={color} fillOpacity={0.3} stroke="none" />
      <Circle cx="10.6" cy="17.4" r="0.9" fill={color} stroke="none" />
      <Circle cx="13.6" cy="16.2" r="0.7" fill={color} stroke="none" />
    </Svg>
  ),
  lab: ({ color, size }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 21V5M20 21V5M3 4h18M3 21h18M8 8h8M12 4v4" />
      <Rect x="8.5" y="11.5" width="7" height="6" rx="1" fill={color} fillOpacity={0.3} />
    </Svg>
  ),
  profile: ({ color, size }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="8.2" r="3.8" fill={color} fillOpacity={0.3} />
      <Path d="M4.5 20.5c.6-4 3.7-6.2 7.5-6.2s6.9 2.2 7.5 6.2" />
    </Svg>
  ),
};

function TabItem({ name, label, focused, onPress, onLongPress }: { name: string; label: string; focused: boolean; onPress: () => void; onLongPress: () => void }) {
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (to: number) => Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 9 }).start();
  const color = focused ? semantic.highlight : colors.amber500;
  const Glyph = GLYPHS[name];
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => spring(0.88)}
      onPressOut={() => spring(1)}
      style={styles.item}
    >
      <Animated.View style={[styles.itemInner, { transform: [{ scale }] }]}>
        <View style={[styles.glow, focused && styles.glowOn]}>
          {Glyph ? Glyph({ color, size: 26 }) : null}
        </View>
        <Text numberOfLines={1} style={[styles.label, { color: focused ? semantic.highlight : semantic.textMuted }, focused && styles.labelOn]}>
          {label}
        </Text>
      </Animated.View>
      {focused ? <View style={styles.marker} /> : null}
    </Pressable>
  );
}

/** Dark, separated tab bar: cyan icons, the active tab lights up lime. */
export function AppTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <LinearGradient colors={['#12304A', '#0B1D31']} style={StyleSheet.absoluteFill} />
      <View style={styles.edge} />
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key]!;
        const label = typeof options.title === 'string' ? options.title : route.name;
        const focused = state.index === index;
        return (
          <TabItem
            key={route.key}
            name={route.name}
            label={label}
            focused={focused}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            }}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingTop: 10, paddingHorizontal: spacing.sm, backgroundColor: '#0B1D31', overflow: 'hidden' },
  edge: { position: 'absolute', top: 0, left: 0, right: 0, height: 2, backgroundColor: colors.amber500, opacity: 0.55 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  itemInner: { alignItems: 'center', gap: 3 },
  glow: { width: 54, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  glowOn: { backgroundColor: 'rgba(200,240,74,0.16)', borderWidth: 1, borderColor: 'rgba(200,240,74,0.55)', shadowColor: '#C8F04A', shadowOpacity: 0.7, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 12 },
  labelOn: { fontFamily: fonts.bodySemibold },
  marker: { position: 'absolute', top: -10, width: 28, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: semantic.highlight },
});
