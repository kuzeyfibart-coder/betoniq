/**
 * Consistency classes of fresh concrete. Numbers from TS EN 206+A2:2021 Çizelge 3-6
 * (clause references only, no standard text):
 *  - S1…S5   slump, EN 12350-2, mm
 *  - F1…F6   flow diameter, EN 12350-5, mm
 *  - SF1…SF3 slump-flow, EN 12350-8, mm (not valid for Dmax > 40 mm)
 *  - C0…C3   degree of compactability, EN 12350-4 (C4 is lightweight concrete only, not listed)
 * The measured value for each kind is stored under a different key, see CONSISTENCY_KINDS.
 */

export const CONSISTENCY_CLASSES = [
  'S1', 'S2', 'S3', 'S4', 'S5',
  'F1', 'F2', 'F3', 'F4', 'F5', 'F6',
  'SF1', 'SF2', 'SF3',
  'C0', 'C1', 'C2', 'C3',
] as const;
export type ConsistencyClass = (typeof CONSISTENCY_CLASSES)[number];

export type ConsistencyKind = 'slump' | 'flow' | 'slump_flow' | 'compactability';

/** Allowed range of the measured value (min/max; null = open end). Compactability limits are the index, not mm. */
export const CONSISTENCY_RANGES: Record<ConsistencyClass, { kind: ConsistencyKind; min: number | null; max: number | null }> = {
  S1: { kind: 'slump', min: 10, max: 40 },
  S2: { kind: 'slump', min: 50, max: 90 },
  S3: { kind: 'slump', min: 100, max: 150 },
  S4: { kind: 'slump', min: 160, max: 210 },
  S5: { kind: 'slump', min: 220, max: null },
  F1: { kind: 'flow', min: null, max: 340 },
  F2: { kind: 'flow', min: 350, max: 410 },
  F3: { kind: 'flow', min: 420, max: 480 },
  F4: { kind: 'flow', min: 490, max: 550 },
  F5: { kind: 'flow', min: 560, max: 620 },
  F6: { kind: 'flow', min: 630, max: null },
  SF1: { kind: 'slump_flow', min: 550, max: 650 },
  SF2: { kind: 'slump_flow', min: 660, max: 750 },
  SF3: { kind: 'slump_flow', min: 760, max: 850 },
  C0: { kind: 'compactability', min: 1.46, max: null },
  C1: { kind: 'compactability', min: 1.26, max: 1.45 },
  C2: { kind: 'compactability', min: 1.11, max: 1.25 },
  C3: { kind: 'compactability', min: 1.04, max: 1.1 },
};

/** Keys of `field_measurements` where each kind of value is stored. */
export const CONSISTENCY_KINDS: Record<ConsistencyKind, { key: string; unit: string }> = {
  slump: { key: 'slump_mm', unit: 'mm' },
  flow: { key: 'flow_mm', unit: 'mm' },
  slump_flow: { key: 'flow_mm', unit: 'mm' },
  compactability: { key: 'compactability', unit: '' },
};

export function isConsistencyClass(value: unknown): value is ConsistencyClass {
  return typeof value === 'string' && (CONSISTENCY_CLASSES as readonly string[]).includes(value);
}

export function consistencyKind(cls: string | null | undefined): ConsistencyKind | null {
  return isConsistencyClass(cls) ? CONSISTENCY_RANGES[cls].kind : null;
}

/**
 * Compares the measured value to the class range. Pass the value that belongs to the
 * class kind (slump for S, flow for F and SF, index for C); 'unknown' when it is missing
 * or the class is not one of the listed ones.
 */
export function checkConsistency(value: number | null | undefined, cls: string | null | undefined): 'ok' | 'low' | 'high' | 'unknown' {
  if (typeof value !== 'number' || !Number.isFinite(value) || !isConsistencyClass(cls)) return 'unknown';
  const { min, max } = CONSISTENCY_RANGES[cls];
  if (min !== null && value < min) return 'low';
  if (max !== null && value > max) return 'high';
  return 'ok';
}

/** The measured value that belongs to the class (slump for S, flow for F/SF, index for C), or null. */
export function consistencyMeasured(
  fm: { slump_mm?: number | null; flow_mm?: number | null; compactability?: number | null } | null | undefined,
  cls: string | null | undefined,
): number | null {
  const kind = consistencyKind(cls);
  if (!kind || !fm) return null;
  const v = fm[CONSISTENCY_KINDS[kind].key as 'slump_mm' | 'flow_mm' | 'compactability'];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** Display text of a class range, e.g. "S3 (100–150 mm)" or "F6 (≥ 630 mm)". */
export function consistencyLabel(cls: ConsistencyClass): string {
  const { kind, min, max } = CONSISTENCY_RANGES[cls];
  const unit = kind === 'compactability' ? '' : ' mm';
  const fmt = (n: number) => (kind === 'compactability' ? String(n).replace('.', ',') : String(n));
  if (min !== null && max !== null) return `${cls} (${fmt(min)}–${fmt(max)}${unit})`;
  if (min !== null) return `${cls} (≥ ${fmt(min)}${unit})`;
  return `${cls} (≤ ${fmt(max as number)}${unit})`;
}
