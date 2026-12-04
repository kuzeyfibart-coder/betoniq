'use client';

import { useEffect, useState } from 'react';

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

/** Face vertex indices with outward normal and base colour (same palette as the mobile app). */
const FACES: { v: [number, number, number, number]; n: V3; color: [number, number, number] }[] = [
  { v: [1, 5, 6, 2], n: [1, 0, 0], color: [6, 188, 179] },
  { v: [4, 0, 3, 7], n: [-1, 0, 0], color: [6, 188, 179] },
  { v: [3, 2, 6, 7], n: [0, 1, 0], color: [230, 215, 135] },
  { v: [4, 5, 1, 0], n: [0, -1, 0], color: [230, 215, 135] },
  { v: [5, 4, 7, 6], n: [0, 0, 1], color: [4, 130, 128] },
  { v: [0, 1, 2, 3], n: [0, 0, -1], color: [4, 130, 128] },
];

function norm(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

const LIGHT = norm([-0.5, -0.75, -0.55]);

function rotate(p: V3, ax: number, ay: number, az: number): V3 {
  let [x, y, z] = p;
  let c = Math.cos(ay);
  let s = Math.sin(ay);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(ax);
  s = Math.sin(ax);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(az);
  s = Math.sin(az);
  [x, y] = [x * c - y * s, x * s + y * c];
  return [x, y, z];
}

const rgb = (c: [number, number, number], k: number) =>
  `rgb(${Math.min(255, Math.round(c[0] * k))},${Math.min(255, Math.round(c[1] * k))},${Math.min(255, Math.round(c[2] * k))})`;

/**
 * Spinning BetonIQ cube (same model as the mobile app): lit glass tiles drawn as a hand-projected
 * 3D model in SVG. One full turn every 2.4 s; stands still when the visitor prefers reduced motion.
 */
export function BrandCube({ size = 44 }: { size?: number }) {
  // Fixed start time keeps the server render and the first client render identical.
  const [t, setT] = useState(1.1);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = performance.now() - 1100;
    const id = window.setInterval(() => setT((performance.now() - start) / 1000), 33);
    return () => window.clearInterval(id);
  }, []);

  const ay = t * ((Math.PI * 2) / 2.4);
  const ax = 0.62 + Math.sin(t * 0.8) * 0.22;
  const az = Math.sin(t * 0.55) * 0.12;
  const bob = Math.sin(t * 1.9) * 0.05;

  const half = size / 2;
  const unit = size * 0.3;
  const cam = 7.5;
  const project = (p: V3): [number, number] => {
    const k = cam / (cam + p[2]);
    return [half + p[0] * unit * k, half + (p[1] + bob * 2) * unit * k];
  };

  const faces = FACES.map((f) => {
    const n = rotate(f.n, ax, ay, az);
    const rv = f.v.map((i) => rotate(VERTS[i]!, ax, ay, az));
    const center: V3 = [
      rv.reduce((a, p) => a + p[0], 0) / 4,
      rv.reduce((a, p) => a + p[1], 0) / 4,
      rv.reduce((a, p) => a + p[2], 0) / 4,
    ];
    const inset = rv.map((p): V3 => [center[0] + (p[0] - center[0]) * 0.72, center[1] + (p[1] - center[1]) * 0.72, center[2] + (p[2] - center[2]) * 0.72]);
    const lit = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    return { f, n, rv, inset, cz: center[2], lit };
  })
    .filter((x) => x.n[2] < 0)
    .sort((a, b) => b.cz - a.cz);

  const pts = (ps: V3[]) => ps.map((p) => project(p).join(',')).join(' ');

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="shrink-0">
      {faces.map(({ f, rv, lit }, i) => {
        const k = 0.36 + lit * 0.8;
        return <polygon key={`f${i}`} points={pts(rv)} fill={rgb(f.color, k * 0.78)} stroke={rgb(f.color, Math.min(1.25, k + 0.25))} strokeWidth={1} strokeLinejoin="round" />;
      })}
      {faces.map(({ f, inset, lit }, i) => {
        const k = 0.4 + lit * 0.85;
        return <polygon key={`i${i}`} points={pts(inset)} fill={rgb(f.color, k)} stroke="#b1abd4" strokeOpacity={0.35} strokeWidth={0.6} strokeLinejoin="round" />;
      })}
    </svg>
  );
}
