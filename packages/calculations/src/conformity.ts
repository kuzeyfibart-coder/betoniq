/**
 * Site acceptance of concrete - TS 13515 (Mart 2025), Ek B1 (bağlayıcı).
 * Clause references only; ⚠️ values listed in docs/STANDARDS.md for the owner.
 *
 *  - B1.2 (6): a set result fci is the mean of ≥ 3 specimens; if the range of the
 *    specimen values exceeds 15 % of fci the set result is invalid.
 *    Specimens excluded for a recorded reason are left out; with 2 left, their
 *    mean is the result.
 *  - B1.2 (7) NOT 2: a 28-day set result lower than the 7-day result is not
 *    taken into account; a single 28-day specimen below the 7-day result is
 *    dropped when at least three specimens exist.
 *  - Çizelge B1.3: n = 1 → fci ≥ fck; n = 2-4 → fcm ≥ fck + 1 and every fci ≥ fck − 4;
 *    n ≥ 5 → fcm ≥ fck + 2 and every fci ≥ fck − 4.
 *  - B1.3.2 / B1.2 (8): slump within the specified consistency class.
 */
import { round } from './util';

export const SITE_ACCEPTANCE = { method: 'ts13515_annex_b1', version: '1.0.0' } as const;

export const RANGE_LIMIT_RATIO = 0.15;

/** "C30/37" -> cylinder 30, cube 37. */
export function parseConcreteClass(value: string | null | undefined): { cylinder: number; cube: number } | null {
  const m = value ? /^C(\d{1,3})\/(\d{1,3})$/.exec(value) : null;
  return m ? { cylinder: Number(m[1]), cube: Number(m[2]) } : null;
}

/** Characteristic strength to compare with: cube value for cubes, cylinder value for cylinders. ⚠️ */
export function fckFor(concreteClass: string | null | undefined, specimenType: string): number | null {
  const c = parseConcreteClass(concreteClass);
  if (!c) return null;
  return specimenType.startsWith('cylinder') ? c.cylinder : c.cube;
}

export type SetResult = {
  /** Set result (mean), 0.1 MPa; null when invalid or not enough values */
  fci: number | null;
  valid: boolean;
  used: number;
  rangeMpa: number | null;
  reason: 'ok' | 'too_few' | 'range' | 'below_7_day';
};

/**
 * One set (same truck, same age). `values` are the specimen strengths still
 * counted (excluded specimens already removed). `sevenDayFci` applies the
 * 7/28-day rule for 28-day sets.
 */
export function evaluateSet(values: number[], sevenDayFci: number | null = null): SetResult {
  let v = values.filter((x) => Number.isFinite(x));
  if (sevenDayFci !== null && v.length >= 3) {
    const below = v.filter((x) => x < sevenDayFci);
    if (below.length === 1) v = v.filter((x) => x >= sevenDayFci);
  }
  if (v.length < 2) return { fci: null, valid: false, used: v.length, rangeMpa: null, reason: 'too_few' };
  const mean = v.reduce((s, x) => s + x, 0) / v.length;
  const range = Math.max(...v) - Math.min(...v);
  const fci = round(mean, 1);
  if (v.length >= 3 && range > RANGE_LIMIT_RATIO * mean) {
    return { fci, valid: false, used: v.length, rangeMpa: round(range, 1), reason: 'range' };
  }
  if (sevenDayFci !== null && fci < sevenDayFci) {
    return { fci, valid: false, used: v.length, rangeMpa: round(range, 1), reason: 'below_7_day' };
  }
  return { fci, valid: true, used: v.length, rangeMpa: round(range, 1), reason: 'ok' };
}

export type GroupResult = {
  n: number;
  fcm: number | null;
  meanCriterion: { required: number; ok: boolean } | null;
  minCriterion: { required: number; ok: boolean; lowest: number } | null;
  conformity: 'conforming' | 'nonconforming' | 'no_data';
};

/** Çizelge B1.3 on the valid set results of one concrete volume. */
export function evaluateGroup(results: number[], fck: number): GroupResult {
  const r = results.filter((x) => Number.isFinite(x));
  const n = r.length;
  if (n === 0) return { n, fcm: null, meanCriterion: null, minCriterion: null, conformity: 'no_data' };
  const fcm = round(r.reduce((s, x) => s + x, 0) / n, 1);
  const lowest = Math.min(...r);
  if (n === 1) {
    const ok = r[0]! >= fck;
    return { n, fcm, meanCriterion: null, minCriterion: { required: fck, ok, lowest }, conformity: ok ? 'conforming' : 'nonconforming' };
  }
  const meanRequired = fck + (n >= 5 ? 2 : 1);
  const minRequired = fck - 4;
  const meanOk = fcm >= meanRequired;
  const minOk = lowest >= minRequired;
  return {
    n,
    fcm,
    meanCriterion: { required: meanRequired, ok: meanOk },
    minCriterion: { required: minRequired, ok: minOk, lowest },
    conformity: meanOk && minOk ? 'conforming' : 'nonconforming',
  };
}

/** Slump (consistency) classes, mm. ⚠️ owner to confirm (TS EN 206 Çizelge 3; not in the owner's set). */
export const SLUMP_CLASSES = {
  S1: { min: 10, max: 40 },
  S2: { min: 50, max: 90 },
  S3: { min: 100, max: 150 },
  S4: { min: 160, max: 210 },
  S5: { min: 220, max: null },
} as const;
export type SlumpClass = keyof typeof SLUMP_CLASSES;

export function checkSlump(slumpMm: number | null | undefined, cls: string | null | undefined): 'ok' | 'low' | 'high' | 'unknown' {
  if (slumpMm === null || slumpMm === undefined || !cls || !(cls in SLUMP_CLASSES)) return 'unknown';
  const c = SLUMP_CLASSES[cls as SlumpClass];
  if (slumpMm < c.min) return 'low';
  if (c.max !== null && slumpMm > c.max) return 'high';
  return 'ok';
}

/** Minutes from plant departure to site arrival ("08:40" → "09:25" = 45); crosses midnight. */
export function travelMinutes(departure: string | null | undefined, arrival: string | null | undefined): number | null {
  const toMin = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
  if (!departure || !arrival) return null;
  return (toMin(arrival) - toMin(departure) + 1440) % 1440;
}

// ---------------------------------------------------------------------------
// 7 → 28 day prediction from the company's OWN history (statistical estimate,
// not a standard value). Without enough history nothing is predicted.
// ---------------------------------------------------------------------------
export const MIN_RATIO_PAIRS = 5;

export type RatioStats = { n: number; mean: number; sd: number };

/** Ratio f7 / f28 over samples that have valid 7- and 28-day set results. */
export function ratioStats(pairs: { f7: number; f28: number }[]): RatioStats | null {
  const r = pairs.filter((p) => p.f28 > 0 && p.f7 > 0).map((p) => p.f7 / p.f28);
  if (r.length < MIN_RATIO_PAIRS) return null;
  const mean = r.reduce((s, x) => s + x, 0) / r.length;
  const sd = Math.sqrt(r.reduce((s, x) => s + (x - mean) ** 2, 0) / (r.length - 1));
  return { n: r.length, mean: round(mean, 3), sd: round(sd, 3) };
}

export type Prediction = {
  predicted: number;
  /** Cautious estimate (≈ 95 % one-sided, normal approximation of the ratio) */
  low: number;
  risk: 'ok' | 'watch' | 'high';
};

/** Predicted 28-day result from a 7-day set result; risk against fck. */
export function predict28(f7: number, stats: RatioStats, fck: number | null): Prediction {
  const predicted = round(f7 / stats.mean, 1);
  const low = round(f7 / (stats.mean + 1.645 * stats.sd), 1);
  const risk = fck === null ? 'ok' : predicted < fck ? 'high' : low < fck ? 'watch' : 'ok';
  return { predicted, low, risk };
}
