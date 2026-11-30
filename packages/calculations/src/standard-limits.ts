/**
 * Reference grading limits from the owner's licensed standards. Only numbers,
 * table references and our own wording are kept here - no standard text.
 * ⚠️ Every value is listed in docs/STANDARDS.md for the owner to verify.
 *
 * Sources:
 *  - TS 706 EN 12620+A1 (Nisan 2009), Çizelge 2: general grading by category
 *  - TS 706 EN 12620+A1, Çizelge 3: mid-size sieve general limits (coarse)
 *  - TS 706 EN 12620+A1, Çizelge 11: maximum fines content categories
 *  - TS 802 (Mart 2016), Çizelge 4: recommended fine aggregate for pumped concrete
 */
import type { EnvelopeRow } from './limits';

export type StandardSource = { standard: string; table: string };

/** ISO 565 R 20 series apertures (mm) used to round 1.4·D, 2·D, d/2 ... */
export const R20_SIEVES_MM = [
  0.063, 0.071, 0.08, 0.09, 0.1, 0.112, 0.125, 0.14, 0.16, 0.18, 0.2, 0.224, 0.25, 0.28, 0.315, 0.355, 0.4, 0.45, 0.5,
  0.56, 0.63, 0.71, 0.8, 0.9, 1, 1.12, 1.25, 1.4, 1.6, 1.8, 2, 2.24, 2.5, 2.8, 3.15, 3.55, 4, 4.5, 5, 5.6, 6.3, 7.1, 8, 9,
  10, 11.2, 12.5, 14, 16, 18, 20, 22.4, 25, 28, 31.5, 35.5, 40, 45, 50, 56, 63, 71, 80, 90, 100, 112, 125,
] as const;

/** Nearest R 20 sieve (ties go to the larger sieve). ⚠️ owner to confirm the rounding rule. */
export function nearestR20(sizeMm: number): number {
  let best: number = R20_SIEVES_MM[0];
  for (const s of R20_SIEVES_MM) {
    if (Math.abs(Math.log(s / sizeMm)) <= Math.abs(Math.log(best / sizeMm)) + 1e-12) best = s;
  }
  return best;
}

export const GRADING_CATEGORIES = ['GF85', 'GC85/20', 'GC80/20', 'GC90/15', 'GNG90', 'GA90', 'GA85', 'TS802_PUMP_SAND'] as const;
export type GradingCategory = (typeof GRADING_CATEGORIES)[number];

export const FINES_CATEGORIES = { 'f1.5': 1.5, f4: 4, f3: 3, f10: 10, f16: 16 } as const;
export type FinesCategory = keyof typeof FINES_CATEGORIES;

const TS706 = 'TS 706 EN 12620+A1:2009';
const TS802 = 'TS 802:2016';

/**
 * Çizelge 2 rows: passing % at 2D, 1.4D, D, d, d/2 ([min, max]; null = not applicable).
 * The D column allows more than 99 % (Çizelge 2, note c: the producer then
 * documents the grading), so 100 is used as the upper bound for D.
 */
const TABLE_2: Record<Exclude<GradingCategory, 'TS802_PUMP_SAND'>, ([number, number] | null)[]> = {
  'GC85/20': [[100, 100], [98, 100], [85, 100], [0, 20], [0, 5]],
  'GC80/20': [[100, 100], [98, 100], [80, 100], [0, 20], [0, 5]],
  'GC90/15': [[100, 100], [98, 100], [90, 100], [0, 15], [0, 5]],
  GF85: [[100, 100], [95, 100], [85, 100], null, null],
  GNG90: [[100, 100], [98, 100], [90, 100], null, null],
  GA90: [[100, 100], [98, 100], [90, 100], null, null],
  GA85: [[100, 100], [98, 100], [85, 100], null, null],
};

/** TS 802 Çizelge 4 (sieve mm, passing % min-max). */
const TS802_PUMP_SAND: EnvelopeRow[] = [
  { sizeMm: 8, min: 100, max: 100 },
  { sizeMm: 5.6, min: 95, max: 100 },
  { sizeMm: 4, min: 85, max: 98 },
  { sizeMm: 2, min: 69, max: 90 },
  { sizeMm: 1, min: 44, max: 74 },
  { sizeMm: 0.5, min: 20, max: 50 },
  { sizeMm: 0.25, min: 8, max: 25 },
  { sizeMm: 0.15, min: 3, max: 10 },
  { sizeMm: 0.063, min: 0, max: 3 },
];

/** Categories that apply to a d/D fraction (first = suggested). */
export function gradingCategoriesFor(d: number, D: number): GradingCategory[] {
  if (!(D > 0) || d < 0 || d >= D) return [];
  if (d === 0) {
    if (D <= 4) return ['GF85', 'TS802_PUMP_SAND'];
    if (D === 8) return ['GNG90', 'GA90', 'GA85', 'TS802_PUMP_SAND'];
    if (D <= 45) return ['GA90', 'GA85'];
    return [];
  }
  if (D / d <= 2 || D <= 11.2) return ['GC85/20', 'GC80/20'];
  return ['GC90/15'];
}

export function finesCategoriesFor(d: number): FinesCategory[] {
  return d > 0 ? ['f1.5', 'f4'] : ['f3', 'f10', 'f16'];
}

export function gradingSource(category: GradingCategory): StandardSource {
  return category === 'TS802_PUMP_SAND' ? { standard: TS802, table: 'Çizelge 4' } : { standard: TS706, table: 'Çizelge 2' };
}

export const FINES_SOURCE: StandardSource = { standard: TS706, table: 'Çizelge 11' };
export const MID_SIEVE_SOURCE: StandardSource = { standard: TS706, table: 'Çizelge 3' };

/** Standard envelope for a category and fraction, largest sieve first. Empty if it does not apply. */
export function standardEnvelope(category: GradingCategory, d: number, D: number): EnvelopeRow[] {
  if (!gradingCategoriesFor(d, D).includes(category)) return [];
  if (category === 'TS802_PUMP_SAND') return TS802_PUMP_SAND;

  const rows = TABLE_2[category];
  const sizes = [2 * D, 1.4 * D, D, d, d / 2];
  const out = new Map<number, EnvelopeRow>();
  sizes.forEach((size, i) => {
    const r = rows[i];
    if (!r || !(size > 0)) return;
    const sieve = nearestR20(size);
    out.set(sieve, { sizeMm: sieve, min: r[0], max: r[1] });
  });

  // Çizelge 3: mid-size sieve for wide coarse fractions.
  if (d > 0 && ((D > 11.2 && D / d > 2) || (D <= 11.2 && D / d > 4))) {
    const mid = nearestR20(D / d < 4 ? D / 1.4 : D / 2);
    if (!out.has(mid)) out.set(mid, { sizeMm: mid, min: 25, max: 70 });
  }
  return [...out.values()].sort((a, b) => b.sizeMm - a.sizeMm);
}
