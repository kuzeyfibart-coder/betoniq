import { colors, fonts, semantic, spacing } from '@betoniq/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useReducer, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Polygon, RadialGradient, Stop } from 'react-native-svg';

type V3 = [number, number, number];

const VERTS: V3[] = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
];

/** Face vertex indices (counter-clockwise seen from outside) with outward normal and base colour. */
const FACES: { v: [number, number, number, number]; n: V3; color: [number, number, number] }[] = [
  { v: [1, 5, 6, 2], n: [1, 0, 0], color: [33, 196, 196] }, // +X cyan
  { v: [4, 0, 3, 7], n: [-1, 0, 0], color: [33, 196, 196] }, // -X cyan
  { v: [3, 2, 6, 7], n: [0, 1, 0], color: [200, 240, 74] }, // +Y lime
  { v: [4, 5, 1, 0], n: [0, -1, 0], color: [200, 240, 74] }, // -Y lime
  { v: [5, 4, 7, 6], n: [0, 0, 1], color: [30, 168, 176] }, // +Z deep teal
  { v: [0, 1, 2, 3], n: [0, 0, -1], color: [30, 168, 176] }, // -Z deep teal
];

const LIGHT: V3 = norm([-0.5, -0.75, -0.55]);

function norm(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function rotate(p: V3, ax: number, ay: number, az: number): V3 {
  let [x, y, z] = p;
  // Y (yaw)
  let c = Math.cos(ay);
  let s = Math.sin(ay);
  [x, z] = [x * c + z * s, -x * s + z * c];
  // X (pitch)
  c = Math.cos(ax);
  s = Math.sin(ax);
  [y, z] = [y * c - z * s, y * s + z * c];
  // Z (roll)
  c = Math.cos(az);
  s = Math.sin(az);
  [x, y] = [x * c - y * s, x * s + y * c];
  return [x, y, z];
}

const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

const rgb = (c: [number, number, number], k: number) =>
  `rgb(${Math.min(255, Math.round(c[0] * k))},${Math.min(255, Math.round(c[1] * k))},${Math.min(255, Math.round(c[2] * k))})`;

/**
 * Spinning BetonIQ cube: lit glass tiles in cyan and lime, drawn as a hand-projected 3D model
 * (react-native has no preserve-3d), with a soft glow and a floor shadow. It pops in on mount.
 */
export function BrandCube({ size = 180 }: { size?: number }) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const t0 = useRef(Date.now());

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last > 30) {
        last = now;
        tick();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const t = (Date.now() - t0.current) / 1000;
  const intro = Math.min(1, t / 0.9);
  const grow = intro >= 1 ? 1 : Math.max(0, easeOutBack(intro));
  const ay = t * ((Math.PI * 2) / 2.4); // exactly one full turn every 2.4 s
  const ax = 0.62 + Math.sin(t * 0.8) * 0.22;
  const az = Math.sin(t * 0.55) * 0.12;
  const bob = Math.sin(t * 1.9) * 0.05;

  const view = size;
  const half = view / 2;
  const unit = size * 0.215 * grow; // cube half-edge in px
  const cam = 7.5;
  const project = (p: V3): [number, number] => {
    const k = cam / (cam + p[2]);
    return [half + p[0] * unit * k, half * 0.92 + (p[1] + bob * 2) * unit * k];
  };

  const faces = FACES.map((f) => {
    const n = rotate(f.n, ax, ay, az);
    const rv = f.v.map((i) => rotate(VERTS[i]!, ax, ay, az));
    const cz = rv.reduce((a, p) => a + p[2], 0) / 4;
    const center: V3 = [
      rv.reduce((a, p) => a + p[0], 0) / 4,
      rv.reduce((a, p) => a + p[1], 0) / 4,
      cz,
    ];
    const inset = rv.map((p): V3 => [center[0] + (p[0] - center[0]) * 0.72, center[1] + (p[1] - center[1]) * 0.72, center[2] + (p[2] - center[2]) * 0.72]);
    const lit = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    return { f, n, rv, inset, cz, lit };
  })
    .filter((x) => x.n[2] < 0) // camera is at -z: front-facing faces point toward -z
    .sort((a, b) => b.cz - a.cz);

  const pts = (ps: V3[]) => ps.map((p) => project(p).join(',')).join(' ');
  const shadowScale = 0.8 + 0.2 * Math.sin(t * 1.9 + Math.PI);

  return (
    <View style={{ width: view, height: view }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={view} height={view} viewBox={`0 0 ${view} ${view}`}>
        <Defs>
          <RadialGradient id="cubeGlow" cx="50%" cy="48%" r="50%">
            <Stop offset="0" stopColor="#21C4C4" stopOpacity="0.38" />
            <Stop offset="0.6" stopColor="#21C4C4" stopOpacity="0.08" />
            <Stop offset="1" stopColor="#21C4C4" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={half} cy={half * 0.95} r={half * 0.98} fill="url(#cubeGlow)" />
        <Ellipse cx={half} cy={view * 0.9} rx={unit * 1.5 * shadowScale} ry={unit * 0.26 * shadowScale} fill="#000" opacity={0.34} />
        {faces.map(({ f, rv, lit }, i) => {
          const k = 0.36 + lit * 0.8;
          return (
            <Polygon key={`f${i}`} points={pts(rv)} fill={rgb(f.color, k * 0.78)} stroke={rgb(f.color, Math.min(1.25, k + 0.25))} strokeWidth={1.4} strokeLinejoin="round" />
          );
        })}
        {faces.map(({ f, inset, lit }, i) => {
          const k = 0.4 + lit * 0.85;
          return (
            <Polygon key={`i${i}`} points={pts(inset)} fill={rgb(f.color, k)} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={0.8} strokeLinejoin="round" />
          );
        })}
      </Svg>
    </View>
  );
}

/**
 * Full-screen loader: the cube, the word mark and a progress bar.
 * With `progress` (0..1) the bar follows it; without, it eases towards ~90%.
 */
export function BrandLoader({ progress }: { progress?: number }) {
  const [auto, setAuto] = useState(0.04);
  const value = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (progress !== undefined) return;
    const id = setInterval(() => setAuto((a) => a + (0.92 - a) * 0.06), 80);
    return () => clearInterval(id);
  }, [progress]);

  const target = Math.max(0, Math.min(1, progress ?? auto));
  useEffect(() => {
    Animated.timing(value, { toValue: target, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [target, value]);

  const width = value.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={styles.loader}>
      <LinearGradient colors={['#0D1B2A', '#08121D']} style={StyleSheet.absoluteFill} />
      <BrandCube size={240} />
      <Text style={styles.word}>
        Beton<Text style={styles.wordAccent}>IQ</Text>
      </Text>
      <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}>
        <Animated.View style={[styles.fill, { width }]}>
          <LinearGradient colors={[colors.amber500, semantic.highlight]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, backgroundColor: '#08121D' },
  word: { fontFamily: fonts.display, fontSize: 36, color: colors.white, letterSpacing: -0.4 },
  wordAccent: { color: colors.amber500 },
  track: { width: 220, height: 8, borderRadius: 4, backgroundColor: '#16304B', overflow: 'hidden', marginTop: spacing.sm },
  fill: { height: 8, borderRadius: 4, overflow: 'hidden' },
});
