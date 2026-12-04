# BetonIQ: Laboratuvar, numune, kırım, agrega ve uygunluk modüllerinin kodu

> Gizli anahtar veya şifre içermez. Her dosya yolu başlıkta yazılı. Mevcut sürüm: 2026-12-04.

## İçindekiler

- 1. Hesaplama paketi (saf fonksiyonlar, testli) (9 dosya)
- 2. Doğrulama (zod) ve ortak yardımcılar (3 dosya)
- 3. Veritabanı (migration) (7 dosya)
- 4. Web: veri katmanı ve sunucu eylemleri (5 dosya)
- 5. Web: Numune sayfaları (7 dosya)
- 6. Web: Laboratuvar / Kırım (3 dosya)
- 7. Web: Agrega (10 dosya)
- 8. Web: Uygunluk ve dayanım analizi (3 dosya)
- 9. Mobil: Numune al ve Kırım (2 dosya)
- 10. Testler (veritabanı) (3 dosya)


---

## 1. Hesaplama paketi (saf fonksiyonlar, testli)

### `packages/calculations/src/concrete.ts`

```ts
/**
 * Concrete calculations, grounded in the owner's licensed standards
 * (clause references only, no standard text). ⚠️ listed in docs/STANDARDS.md.
 *
 *  - Compressive strength  TS EN 12390-3 (Eylül 2019), madde 8:
 *      fc = F / Ac, reported to the nearest 0.1 MPa.
 *      Ac from the specified (nominal) dimensions or measured ones.
 *  - Specimen density      reported to the nearest 10 kg/m³ (TS EN 12390-3, madde 9 n).
 *  - Fresh density         TS EN 12350-6 (Eylül 2019), madde 8: (m2 − m1) / V, nearest 10 kg/m³.
 *  - Slump                 TS EN 12350-2 (Eylül 2019): recorded to the nearest 10 mm.
 */
import { CalculationInputError } from './sieve';
import { round } from './util';

export const COMPRESSIVE_STRENGTH = { method: 'compressive_strength', version: '2.0.0' } as const;
export const FRESH_DENSITY = { method: 'fresh_density', version: '1.0.0' } as const;

export const SPECIMEN_TYPES = ['cube_150', 'cube_100', 'cylinder_150x300', 'cylinder_100x200'] as const;
export type SpecimenType = (typeof SPECIMEN_TYPES)[number];

/** Nominal dimensions (mm). */
export const NOMINAL: Record<SpecimenType, { shape: 'cube' | 'cylinder'; a: number; h: number }> = {
  cube_150: { shape: 'cube', a: 150, h: 150 },
  cube_100: { shape: 'cube', a: 100, h: 100 },
  cylinder_150x300: { shape: 'cylinder', a: 150, h: 300 },
  cylinder_100x200: { shape: 'cylinder', a: 100, h: 200 },
};

export type CompressiveInput = {
  specimenType: SpecimenType;
  /** Maximum load at failure (kN) */
  loadKn: number;
  /** Measured sides of the loaded face (cube) or diameter (cylinder), mm; nominal when omitted. */
  sideAMm?: number | null;
  sideBMm?: number | null;
  heightMm?: number | null;
  massG?: number | null;
};

export type CompressiveResult = {
  strengthMpa: number;
  areaMm2: number;
  densityKgM3: number | null;
  dimensions: 'nominal' | 'measured';
};

const pos = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

export function calculateCompressiveStrength(input: CompressiveInput): CompressiveResult {
  const nominal = NOMINAL[input.specimenType];
  if (!nominal) throw new CalculationInputError('specimenType');
  if (!pos(input.loadKn)) throw new CalculationInputError('load');
  for (const v of [input.sideAMm, input.sideBMm, input.heightMm, input.massG]) {
    if (v !== null && v !== undefined && !pos(v)) throw new CalculationInputError('dimension');
  }
  const measured = pos(input.sideAMm);
  const a = measured ? input.sideAMm! : nominal.a;
  const b = nominal.shape === 'cube' ? (pos(input.sideBMm) ? input.sideBMm : a) : a;
  const h = pos(input.heightMm) ? input.heightMm : nominal.h;

  // Ac rounded to the nearest 1 mm² (TS EN 12390-3, Ek B).
  const area = Math.round(nominal.shape === 'cube' ? a * b : (Math.PI * a * a) / 4);
  const strength = round((input.loadKn * 1000) / area, 1);
  const volumeMm3 = nominal.shape === 'cube' ? a * b * h : ((Math.PI * a * a) / 4) * h;
  const density = pos(input.massG) ? Math.round(((input.massG / 1000) / (volumeMm3 / 1e9)) / 10) * 10 : null;
  return { strengthMpa: strength, areaMm2: area, densityKgM3: density, dimensions: measured ? 'measured' : 'nominal' };
}

/** Mean of the specimens tested at the same age, to 0.1 MPa. */
export function meanStrength(values: number[]): number | null {
  const ok = values.filter((v) => Number.isFinite(v));
  if (!ok.length) return null;
  return round(ok.reduce((s, v) => s + v, 0) / ok.length, 1);
}

export type FreshDensityInput = { containerMassKg: number; filledMassKg: number; containerVolumeM3: number };

export function calculateFreshDensity(input: FreshDensityInput): number {
  if (!pos(input.containerVolumeM3)) throw new CalculationInputError('volume');
  if (!(input.filledMassKg > input.containerMassKg) || input.containerMassKg < 0) throw new CalculationInputError('mass');
  return Math.round((input.filledMassKg - input.containerMassKg) / input.containerVolumeM3 / 10) * 10;
}

/** Slump recorded to the nearest 10 mm. */
export function roundSlump(mm: number): number {
  return Math.round(mm / 10) * 10;
}

/** Day the specimen is due for testing (sampling date + planned age). */
export function dueDate(sampledAt: string | Date, ageDays: number): Date {
  const d = new Date(sampledAt);
  d.setUTCDate(d.getUTCDate() + ageDays);
  return d;
}
```

### `packages/calculations/src/conformity.ts`

```ts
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
```

### `packages/calculations/src/index.ts`

```ts
export * from './sieve';
export * from './methylene-blue';
export * from './limits';
export * from './standard-limits';
export * from './concrete';
export * from './conformity';
export { round } from './util';
```

### `packages/calculations/src/limits.ts`

```ts
/**
 * Conformity checks. Two independent envelopes:
 *  - "standard": reference limits from the owner's standards (standard-limits.ts),
 *    chosen per aggregate (grading category, fines category);
 *  - "own": limits the USER entered (supplier declaration / own specification).
 * Nothing is invented: with no limits the result is 'no_limits', never 'conforming'.
 */
import type { SieveResult } from './sieve';
import { FINES_CATEGORIES, standardEnvelope, type FinesCategory, type GradingCategory } from './standard-limits';

export type EnvelopeRow = { sizeMm: number; min: number | null; max: number | null };

export type SieveLimit = { sizeMm: number; minPassingPct?: number | null; maxPassingPct?: number | null };

export type AggregateLimits = {
  sieve?: SieveLimit[];
  maxFinesPct?: number | null;
  maxMbValue?: number | null;
  /** Standard grading category used as the reference curve (null = none). */
  standardGrading?: GradingCategory | null;
  /** Standard fines category (null = none). */
  standardFines?: FinesCategory | null;
};

export type Conformity = 'conforming' | 'nonconforming' | 'no_limits';

export type LimitFailure =
  | { kind: 'sieve'; sizeMm: number; value: number; min: number | null; max: number | null }
  | { kind: 'fines'; value: number; max: number }
  | { kind: 'mb'; value: number; max: number };

export type ConformityResult = {
  conformity: Conformity;
  failures: LimitFailure[];
  /** Limit sieves that were not part of the test, so could not be checked. */
  unchecked?: number[];
};

const has = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

function checkEnvelope(result: SieveResult, rows: EnvelopeRow[], maxFines: number | null): ConformityResult {
  const failures: LimitFailure[] = [];
  const unchecked: number[] = [];
  let checked = 0;
  for (const limit of rows) {
    if (!has(limit.min) && !has(limit.max)) continue;
    const row = result.rows.find((r) => Math.abs(r.sizeMm - limit.sizeMm) < 1e-9);
    if (!row) {
      unchecked.push(limit.sizeMm);
      continue;
    }
    checked += 1;
    const min = has(limit.min) ? limit.min : null;
    const max = has(limit.max) ? limit.max : null;
    if ((min !== null && row.passingPct < min) || (max !== null && row.passingPct > max)) {
      failures.push({ kind: 'sieve', sizeMm: row.sizeMm, value: row.passingPct, min, max });
    }
  }
  if (has(maxFines)) {
    checked += 1;
    if (result.finesPct > maxFines) failures.push({ kind: 'fines', value: result.finesPct, max: maxFines });
  }
  const conformity: Conformity = checked === 0 ? 'no_limits' : failures.length ? 'nonconforming' : 'conforming';
  return unchecked.length ? { conformity, failures, unchecked } : { conformity, failures };
}

/** The user's own envelope as rows. */
export function ownEnvelope(limits: AggregateLimits | null | undefined): EnvelopeRow[] {
  return (limits?.sieve ?? []).map((l) => ({ sizeMm: l.sizeMm, min: l.minPassingPct ?? null, max: l.maxPassingPct ?? null }));
}

/** Reference envelope chosen on the aggregate card (empty when none or not applicable). */
export function referenceEnvelope(limits: AggregateLimits | null | undefined, d: number | null, D: number | null): EnvelopeRow[] {
  if (!limits?.standardGrading || d === null || D === null) return [];
  return standardEnvelope(limits.standardGrading, d, D);
}

/** Against the user's own limits. */
export function evaluateSieve(result: SieveResult, limits: AggregateLimits | null | undefined): ConformityResult {
  return checkEnvelope(result, ownEnvelope(limits), limits?.maxFinesPct ?? null);
}

/** Against the standard reference chosen on the card. */
export function evaluateSieveStandard(
  result: SieveResult,
  limits: AggregateLimits | null | undefined,
  d: number | null,
  D: number | null,
): ConformityResult {
  const fines = limits?.standardFines ? FINES_CATEGORIES[limits.standardFines] : null;
  return checkEnvelope(result, referenceEnvelope(limits, d, D), fines);
}

/** Overall outcome: any failure wins; otherwise conforming if anything was checked. */
export function combineConformity(...results: ConformityResult[]): Conformity {
  if (results.some((r) => r.conformity === 'nonconforming')) return 'nonconforming';
  if (results.some((r) => r.conformity === 'conforming')) return 'conforming';
  return 'no_limits';
}

export function evaluateMethyleneBlue(mbValue: number, limits: AggregateLimits | null | undefined): ConformityResult {
  if (!has(limits?.maxMbValue)) return { conformity: 'no_limits', failures: [] };
  if (mbValue > limits.maxMbValue) {
    return { conformity: 'nonconforming', failures: [{ kind: 'mb', value: mbValue, max: limits.maxMbValue }] };
  }
  return { conformity: 'conforming', failures: [] };
}
```

### `packages/calculations/src/methylene-blue.ts`

```ts
/**
 * Methylene blue value of the 0/2 mm fraction.
 *
 * General method: MB = V1 / M1 × 10  (g of dye per kg of fraction)
 * V1: total volume of dye solution added (ml), M1: mass of the test portion (g).
 * The ×10 assumes the usual 10 g/l dye solution. ⚠️ owner to confirm.
 */
import { CalculationInputError } from './sieve';
import { round } from './util';

export const METHYLENE_BLUE = { method: 'methylene_blue', version: '1.0.0' } as const;

export type MethyleneBlueInput = {
  /** M1 - mass of the 0/2 mm test portion (g) */
  sampleMassG: number;
  /** V1 - total dye solution added (ml) */
  dyeVolumeMl: number;
};

export type MethyleneBlueResult = { mbValue: number };

export function calculateMethyleneBlue(input: MethyleneBlueInput): MethyleneBlueResult {
  if (!Number.isFinite(input.sampleMassG) || input.sampleMassG <= 0) throw new CalculationInputError('sampleMass');
  if (!Number.isFinite(input.dyeVolumeMl) || input.dyeVolumeMl < 0) throw new CalculationInputError('dyeVolume');
  return { mbValue: round((input.dyeVolumeMl / input.sampleMassG) * 10, 2) };
}
```

### `packages/calculations/src/sieve.ts`

```ts
/**
 * Aggregate sieve analysis (grading) and fines content.
 *
 * General method used across the industry (washing + dry sieving):
 *   - percentage retained on each sieve   = R_i / M1 × 100
 *   - cumulative passing                  = 100 − Σ retained %
 *   - fines (< 0.063 mm)                  = ((M1 − M2) + P) / M1 × 100
 *   - mass balance check                  = (M2 − (ΣR_i + P)) / M2 × 100
 * M1: initial dry mass, M2: dry mass after washing, R_i: retained on sieve i,
 * P: material in the pan. ⚠️ Formulas are to be confirmed by the owner
 * (docs/STANDARDS.md); limits always come from the user, never from here.
 */
import { round } from './util';

export const SIEVE_ANALYSIS = { method: 'sieve_analysis', version: '1.0.0' } as const;

/** Aperture of the fines sieve (mm). */
export const FINES_SIEVE_MM = 0.063;

/** Common test sieve apertures (mm), smallest first. ⚠️ owner to confirm the default sets. */
export const STANDARD_SIEVES_MM = [
  0.063, 0.125, 0.25, 0.5, 1, 2, 4, 5.6, 8, 11.2, 16, 22.4, 31.5, 45, 63,
] as const;

/** Mass balance difference above this percentage is flagged for the user to re-check. ⚠️ */
export const MASS_BALANCE_WARNING_PCT = 1;

export type SieveInput = {
  /** M1 - initial dry mass of the test portion (g) */
  dryMassG: number;
  /** M2 - dry mass after washing out the fines (g) */
  washedDryMassG: number;
  /** Mass retained on each sieve (g); any order */
  retained: { sizeMm: number; massG: number }[];
  /** P - material passing the smallest sieve, collected in the pan (g) */
  panMassG: number;
};

export type SieveRow = {
  sizeMm: number;
  retainedG: number;
  retainedPct: number;
  cumulativeRetainedPct: number;
  passingPct: number;
};

export type SieveResult = {
  /** Largest sieve first (the order the sieves are stacked). */
  rows: SieveRow[];
  finesPct: number;
  totalRetainedG: number;
  massBalancePct: number;
  massBalanceWarning: boolean;
};

export class CalculationInputError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = 'CalculationInputError';
  }
}

function positive(value: number, code: string): void {
  if (!Number.isFinite(value) || value <= 0) throw new CalculationInputError(code);
}

function nonNegative(value: number, code: string): void {
  if (!Number.isFinite(value) || value < 0) throw new CalculationInputError(code);
}

/** Suggested sieves for a d/D fraction: from the fines sieve up to the first sieve ≥ 2·D. */
export function defaultSieveSet(upperSizeMm: number | null | undefined): number[] {
  const max = upperSizeMm && upperSizeMm > 0 ? upperSizeMm * 2 : 63;
  const sizes: number[] = [];
  for (const size of STANDARD_SIEVES_MM) {
    sizes.push(size);
    if (size >= max) break;
  }
  return sizes;
}

export function calculateSieveAnalysis(input: SieveInput): SieveResult {
  positive(input.dryMassG, 'dryMass');
  positive(input.washedDryMassG, 'washedDryMass');
  nonNegative(input.panMassG, 'panMass');
  if (input.washedDryMassG > input.dryMassG) throw new CalculationInputError('washedAboveDry');
  if (input.retained.length === 0) throw new CalculationInputError('noSieves');

  const seen = new Set<number>();
  for (const r of input.retained) {
    positive(r.sizeMm, 'sieveSize');
    nonNegative(r.massG, 'retainedMass');
    if (seen.has(r.sizeMm)) throw new CalculationInputError('duplicateSieve');
    seen.add(r.sizeMm);
  }

  const m1 = input.dryMassG;
  const sorted = [...input.retained].sort((a, b) => b.sizeMm - a.sizeMm);
  let cumulative = 0;
  const rows: SieveRow[] = sorted.map((r) => {
    const pct = (r.massG / m1) * 100;
    cumulative += pct;
    return {
      sizeMm: r.sizeMm,
      retainedG: r.massG,
      retainedPct: round(pct, 1),
      cumulativeRetainedPct: round(cumulative, 1),
      passingPct: round(Math.max(0, 100 - cumulative), 1),
    };
  });

  const totalRetainedG = sorted.reduce((sum, r) => sum + r.massG, 0);
  const finesPct = ((m1 - input.washedDryMassG + input.panMassG) / m1) * 100;
  const massBalancePct = ((input.washedDryMassG - (totalRetainedG + input.panMassG)) / input.washedDryMassG) * 100;

  return {
    rows,
    finesPct: round(finesPct, 1),
    totalRetainedG: round(totalRetainedG, 1),
    massBalancePct: round(massBalancePct, 2),
    massBalanceWarning: Math.abs(massBalancePct) > MASS_BALANCE_WARNING_PCT,
  };
}
```

### `packages/calculations/src/standard-limits.ts`

```ts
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
```

### `packages/calculations/src/util.ts`

```ts
/** Rounds half away from zero to `digits` decimals (avoids 1.005 → 1.00 float surprises). */
export function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  // toPrecision(12) removes binary noise such as 1.005 × 100 = 100.49999999999999.
  return (Math.sign(value) * Math.round(Number((Math.abs(value) * factor).toPrecision(12)))) / factor;
}
```

### `packages/calculations/src/conformity.test.ts`

```ts
import { describe, expect, it } from 'vitest';

import { checkSlump, evaluateGroup, evaluateSet, fckFor, parseConcreteClass, predict28, ratioStats, travelMinutes } from './index';

describe('TS 13515 Ek B1 - set result', () => {
  it('owner\'s table B1.2 examples: range > 15 % of the mean is invalid', () => {
    // C20/25: 22.0 / 29.1 / 25.4 -> mean 25.5, range 7.1 > 3.8
    expect(evaluateSet([22.0, 29.1, 25.4])).toMatchObject({ fci: 25.5, valid: false, reason: 'range', rangeMpa: 7.1 });
    // C35/45: 48.7 / 49.1 / 48.3 -> mean 48.7, range 0.8
    expect(evaluateSet([48.7, 49.1, 48.3])).toMatchObject({ fci: 48.7, valid: true, reason: 'ok' });
  });

  it('with one specimen excluded, the remaining two give the result', () => {
    // C25/30 example 2: 26.0 excluded for a defect -> 32.3 / 33.1
    expect(evaluateSet([32.3, 33.1])).toMatchObject({ fci: 32.7, valid: true, used: 2 });
    expect(evaluateSet([32.3]).reason).toBe('too_few');
  });

  it('7/28-day rule', () => {
    expect(evaluateSet([30, 31, 32], 33)).toMatchObject({ valid: false, reason: 'below_7_day' });
    // one 28-day specimen below the 7-day result is dropped
    expect(evaluateSet([38, 39, 30], 32)).toMatchObject({ fci: 38.5, used: 2, valid: true });
  });
});

describe('TS 13515 Çizelge B1.3', () => {
  it('n = 1: fci >= fck', () => {
    expect(evaluateGroup([37.5], 37).conformity).toBe('conforming');
    expect(evaluateGroup([36.9], 37).conformity).toBe('nonconforming');
  });
  it('n = 2-4: mean >= fck + 1 and each >= fck - 4', () => {
    const g = evaluateGroup([38, 39, 37], 37);
    expect(g).toMatchObject({ n: 3, fcm: 38, conformity: 'conforming' });
    expect(evaluateGroup([45, 32.9], 37).conformity).toBe('nonconforming'); // 32.9 < 33
  });
  it('n >= 5: mean >= fck + 2', () => {
    expect(evaluateGroup([38, 38, 38, 38, 38], 37).conformity).toBe('nonconforming');
    expect(evaluateGroup([39, 39, 39, 39, 39], 37).conformity).toBe('conforming');
  });
  it('no data', () => {
    expect(evaluateGroup([], 37).conformity).toBe('no_data');
  });
});

describe('classes and checks', () => {
  it('concrete class and fck by specimen', () => {
    expect(parseConcreteClass('C30/37')).toEqual({ cylinder: 30, cube: 37 });
    expect(fckFor('C30/37', 'cube_150')).toBe(37);
    expect(fckFor('C30/37', 'cylinder_150x300')).toBe(30);
    expect(fckFor(null, 'cube_150')).toBeNull();
  });
  it('slump class', () => {
    expect(checkSlump(120, 'S3')).toBe('ok');
    expect(checkSlump(90, 'S3')).toBe('low');
    expect(checkSlump(160, 'S3')).toBe('high');
    expect(checkSlump(260, 'S5')).toBe('ok');
    expect(checkSlump(null, 'S3')).toBe('unknown');
  });
  it('travel minutes', () => {
    expect(travelMinutes('08:40', '09:25')).toBe(45);
    expect(travelMinutes('23:30', '00:20')).toBe(50);
    expect(travelMinutes(null, '09:00')).toBeNull();
  });
});

describe('7 → 28 day prediction (company history)', () => {
  const pairs = [
    { f7: 28, f28: 40 },
    { f7: 27, f28: 39 },
    { f7: 29, f28: 41 },
    { f7: 26.5, f28: 38 },
    { f7: 28.5, f28: 40.5 },
  ];
  it('needs at least 5 pairs', () => {
    expect(ratioStats(pairs.slice(0, 4))).toBeNull();
  });
  it('learns the ratio and predicts', () => {
    const s = ratioStats(pairs)!;
    expect(s.n).toBe(5);
    expect(s.mean).toBeCloseTo(0.7, 2);
    const p = predict28(28, s, 37);
    expect(p.predicted).toBeCloseTo(40, 0);
    expect(p.risk).toBe('ok');
    expect(predict28(24, s, 37).risk).toBe('high'); // ≈ 34.3 < 37
  });
});
```

---

## 2. Doğrulama (zod) ve ortak yardımcılar

### `packages/validation/src/samples.ts`

```ts
import { z } from 'zod';

import { decimal, optionalDecimal } from './aggregate';
import { msg } from './messages';

export const CONCRETE_CLASSES = [
  'C8/10', 'C12/15', 'C16/20', 'C20/25', 'C25/30', 'C30/37', 'C35/45', 'C40/50', 'C45/55', 'C50/60', 'C55/67', 'C60/75',
] as const;

export const SPECIMEN_TYPE_VALUES = ['cube_150', 'cube_100', 'cylinder_150x300', 'cylinder_100x200'] as const;
export const CURING_METHODS = ['water_tank', 'moist_room', 'field', 'other'] as const;

const optionalText = (max: number, field: Parameters<typeof msg>[0]) =>
  z
    .string()
    .trim()
    .max(max, { error: msg('validation.textMax', { field, max }) })
    .transform((v) => (v === '' ? null : v));

const dateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, { error: msg('samples.v.dateTime') })
  .refine((v) => !Number.isNaN(Date.parse(v)) && Date.parse(v) <= Date.now() + 86_400_000, { error: msg('samples.v.dateTime') });

export const specimenPlanRowSchema = z.object({
  count: decimal('samples.f.count', { min: 1, max: 12 }).refine((v) => Number.isInteger(v), {
    error: msg('aggregate.v.integer', { field: 'samples.f.count' }),
  }),
  type: z.enum(SPECIMEN_TYPE_VALUES, { error: msg('samples.v.specimenType') }),
  age: decimal('samples.f.age', { min: 1, max: 365 }).refine((v) => Number.isInteger(v), {
    error: msg('aggregate.v.integer', { field: 'samples.f.age' }),
  }),
  curing: z.enum(CURING_METHODS).default('water_tank'),
});

export const sampleSchema = z.object({
  delivery_id: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.uuid({ error: msg('validation.invalidId') }).nullable()),
  sampled_at: dateTime,
  plant_id: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.uuid({ error: msg('validation.invalidId') }).nullable()),
  concrete_class: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.enum(CONCRETE_CLASSES, { error: msg('samples.v.concreteClass') }).nullable()),
  customer_name: optionalText(300, 'samples.f.customer'),
  site_name: optionalText(300, 'samples.f.site'),
  delivery_note_no: optionalText(60, 'samples.f.deliveryNote'),
  truck_plate: optionalText(20, 'samples.f.truckPlate'),
  truck_departure_time: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: msg('samples.v.time') }).nullable()),
  truck_arrival_time: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: msg('samples.v.time') }).nullable()),
  consistency_class: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.enum(['S1', 'S2', 'S3', 'S4', 'S5'], { error: msg('samples.v.consistency') }).nullable()),
  structural_element: optionalText(200, 'samples.f.element'),
  sampling_location: optionalText(300, 'samples.f.location'),
  notes: optionalText(2000, 'aggregate.f.notes'),
  slump_mm: optionalDecimal('samples.f.slump', { min: 0, max: 300 }),
  concrete_temp_c: optionalDecimal('samples.f.concreteTemp', { min: -10, max: 60 }),
  ambient_temp_c: optionalDecimal('samples.f.ambientTemp', { min: -40, max: 60 }),
  air_content_pct: optionalDecimal('samples.f.air', { min: 0, max: 20 }),
  fresh_density: optionalDecimal('samples.f.freshDensity', { min: 1000, max: 3500 }),
  specimens: z.array(specimenPlanRowSchema).min(1, { error: msg('samples.v.noSpecimens') }).max(10),
});
export type SampleInput = z.infer<typeof sampleSchema>;

export const compressiveEntrySchema = z.object({
  specimen_id: z.uuid({ error: msg('validation.invalidId') }),
  load_kn: decimal('samples.f.load', { gt: 0 }),
  side_a_mm: optionalDecimal('samples.f.sideA', { gt: 0 }),
  side_b_mm: optionalDecimal('samples.f.sideB', { gt: 0 }),
  height_mm: optionalDecimal('samples.f.height', { gt: 0 }),
  mass_g: optionalDecimal('samples.f.mass', { gt: 0 }),
  failure_ok: z.boolean(),
});

export const excludeResultSchema = z.object({
  id: z.uuid({ error: msg('validation.invalidId') }),
  reason: z
    .string()
    .trim()
    .min(3, { error: msg('validation.textMin', { field: 'fields.reason', min: 3 }) })
    .max(500, { error: msg('validation.textMax', { field: 'fields.reason', max: 500 }) }),
});

export const compressiveTestSchema = z.object({
  sample_id: z.uuid({ error: msg('validation.invalidId') }),
  age_days: z.number().int().min(0).max(365),
  tested_at: dateTime,
  notes: optionalText(2000, 'aggregate.f.notes'),
  entries: z.array(compressiveEntrySchema).min(1, { error: msg('samples.v.noResults') }).max(24),
});
export type CompressiveTestInput = z.infer<typeof compressiveTestSchema>;

export const fieldInspectionSchema = z.object({
  inspected_at: dateTime,
  plant_id: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.uuid({ error: msg('validation.invalidId') }).nullable()),
  site_name: optionalText(300, 'samples.f.site'),
  delivery_note_no: optionalText(60, 'samples.f.deliveryNote'),
  consistency_class: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.enum(['S1', 'S2', 'S3', 'S4', 'S5'], { error: msg('samples.v.consistency') }).nullable()),
  concrete_class: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.enum(CONCRETE_CLASSES, { error: msg('samples.v.concreteClass') }).nullable()),
  slump_mm: optionalDecimal('samples.f.slump', { min: 0, max: 300 }),
  concrete_temp_c: optionalDecimal('samples.f.concreteTemp', { min: -10, max: 60 }),
  ambient_temp_c: optionalDecimal('samples.f.ambientTemp', { min: -40, max: 60 }),
  air_content_pct: optionalDecimal('samples.f.air', { min: 0, max: 20 }),
  fresh_density: optionalDecimal('samples.f.freshDensity', { min: 1000, max: 3500 }),
  result: z.enum(['pass', 'fail', 'observation']),
  notes: optionalText(2000, 'aggregate.f.notes'),
});
export type FieldInspectionInput = z.infer<typeof fieldInspectionSchema>;
```

### `packages/validation/src/aggregate.ts`

```ts
import type { MessageKey } from '@betoniq/shared';
import { z } from 'zod';

import { msg } from './messages';

export const AGGREGATE_TYPES = ['natural_sand', 'crushed_sand', 'crushed_stone', 'gravel', 'filler', 'other'] as const;
export type AggregateType = (typeof AGGREGATE_TYPES)[number];

/** "1,5" / "1.5" / " 2 " -> number; "" -> undefined. */
function toNumber(v: unknown): unknown {
  if (typeof v !== 'string') return v;
  const s = v.trim().replace(',', '.');
  if (s === '') return undefined;
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : Number.NaN;
}

type Range = { min?: number; max?: number; gt?: number };

function numberSchema(field: MessageKey, range: Range) {
  let s = z.number({ error: msg('aggregate.v.number', { field }) });
  if (range.gt !== undefined) s = s.gt(range.gt, { error: msg('aggregate.v.positive', { field }) });
  if (range.min !== undefined && range.max !== undefined) {
    const e = msg('aggregate.v.range', { field, min: range.min, max: range.max });
    s = s.min(range.min, { error: e }).max(range.max, { error: e });
  } else if (range.min !== undefined) {
    s = s.min(range.min, { error: msg('aggregate.v.min', { field, min: range.min }) });
  }
  return s;
}

/** Required decimal number (accepts a comma). */
export const decimal = (field: MessageKey, range: Range = {}) =>
  z.preprocess(toNumber, numberSchema(field, range).optional()).refine((v) => v !== undefined, {
    error: msg('aggregate.v.required', { field }),
  }) as unknown as z.ZodType<number>;

/** Optional decimal number: empty -> null. */
export const optionalDecimal = (field: MessageKey, range: Range = {}) =>
  z.preprocess(toNumber, numberSchema(field, range).optional()).transform((v) => v ?? null);

const optionalText = (max: number, field: MessageKey) =>
  z
    .string()
    .trim()
    .max(max, { error: msg('validation.textMax', { field, max }) })
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

const uuid = z.uuid({ error: msg('validation.invalidId') });

export const aggregateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, { error: msg('validation.textMin', { field: 'aggregate.f.name', min: 2 }) })
      .max(200, { error: msg('validation.textMax', { field: 'aggregate.f.name', max: 200 }) }),
    supplier_name: optionalText(200, 'aggregate.f.supplier'),
    quarry_location: optionalText(300, 'aggregate.f.quarry'),
    material_type: z.enum(AGGREGATE_TYPES, { error: msg('aggregate.v.type') }),
    size_lower: optionalDecimal('aggregate.f.sizeLower', { min: 0, max: 125 }),
    size_upper: optionalDecimal('aggregate.f.sizeUpper', { min: 0, max: 125 }),
    plant_id: z
      .string()
      .transform((v) => (v === '' ? null : v))
      .pipe(uuid.nullable())
      .optional(),
    test_interval_days: optionalDecimal('aggregate.f.interval', { min: 1, max: 365 }).refine(
      (v) => v === null || Number.isInteger(v),
      { error: msg('aggregate.v.integer', { field: 'aggregate.f.interval' }) },
    ),
    notes: optionalText(2000, 'aggregate.f.notes'),
  })
  .superRefine((v, ctx) => {
    const both = v.size_lower !== null && v.size_upper !== null;
    if ((v.size_lower === null) !== (v.size_upper === null) || (both && v.size_lower! >= v.size_upper!)) {
      ctx.addIssue({ code: 'custom', path: ['size_upper'], message: msg('aggregate.v.sizeFraction') });
    }
  })
  .transform(({ size_lower, size_upper, ...rest }) => ({
    ...rest,
    size_fraction: size_lower !== null && size_upper !== null ? `${size_lower}-${size_upper}` : null,
  }));
export type AggregateInput = z.infer<typeof aggregateSchema>;

/** "0-4" -> { lower: 0, upper: 4 } */
export function parseSizeFraction(value: string | null | undefined): { lower: number; upper: number } | null {
  const m = value ? /^([0-9.]+)-([0-9.]+)$/.exec(value) : null;
  return m ? { lower: Number(m[1]), upper: Number(m[2]) } : null;
}

const pct = (field: MessageKey) => optionalDecimal(field, { min: 0, max: 100 });

export const sieveLimitRowSchema = z
  .object({ sizeMm: z.number().positive(), minPassingPct: pct('aggregate.f.minPassing'), maxPassingPct: pct('aggregate.f.maxPassing') })
  .refine((r) => r.minPassingPct === null || r.maxPassingPct === null || r.minPassingPct <= r.maxPassingPct, {
    error: msg('aggregate.v.minAboveMax'),
  });

const GRADING = ['GF85', 'GC85/20', 'GC80/20', 'GC90/15', 'GNG90', 'GA90', 'GA85', 'TS802_PUMP_SAND'] as const;
const FINES = ['f1.5', 'f4', 'f3', 'f10', 'f16'] as const;
const emptyToNull = (v: unknown) => (v === '' || v === undefined ? null : v);

export const limitsSchema = z.object({
  standardGrading: z.preprocess(emptyToNull, z.enum(GRADING).nullable()),
  standardFines: z.preprocess(emptyToNull, z.enum(FINES).nullable()),
  sieve: z.array(sieveLimitRowSchema).max(30),
  maxFinesPct: pct('aggregate.f.maxFines'),
  maxMbValue: optionalDecimal('aggregate.f.maxMb', { min: 0, max: 100 }),
});
export type LimitsInput = z.infer<typeof limitsSchema>;

const testDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: msg('aggregate.v.date') })
  .refine((v) => !Number.isNaN(Date.parse(v)) && Date.parse(v) <= Date.now() + 86_400_000, { error: msg('aggregate.v.date') });

const testCommon = {
  aggregate_id: z.uuid({ error: msg('aggregate.v.selectAggregate') }),
  tested_on: testDate,
  sample_ref: optionalText(60, 'aggregate.f.sampleRef'),
  notes: optionalText(2000, 'aggregate.f.notes'),
  final: z.boolean(),
};

export const sieveTestSchema = z.object({
  ...testCommon,
  dry_mass_g: decimal('aggregate.f.dryMass', { gt: 0 }),
  washed_dry_mass_g: decimal('aggregate.f.washedMass', { gt: 0 }),
  pan_mass_g: decimal('aggregate.f.panMass', { min: 0 }),
  retained: z
    .array(z.object({ sizeMm: z.number().positive(), massG: decimal('aggregate.f.retained', { min: 0 }) }))
    .min(1, { error: msg('aggregate.v.noSieves') })
    .max(30),
});
export type SieveTestInput = z.infer<typeof sieveTestSchema>;

export const methyleneBlueTestSchema = z.object({
  ...testCommon,
  sample_mass_g: decimal('aggregate.f.sampleMass', { gt: 0 }),
  dye_volume_ml: decimal('aggregate.f.dyeVolume', { min: 0 }),
});
export type MethyleneBlueTestInput = z.infer<typeof methyleneBlueTestSchema>;

export const invalidateTestSchema = z.object({
  id: uuid,
  reason: z
    .string()
    .trim()
    .min(3, { error: msg('validation.textMin', { field: 'fields.reason', min: 3 }) })
    .max(500, { error: msg('validation.textMax', { field: 'fields.reason', max: 500 }) }),
});
```

### `packages/shared/src/pagination.ts`

```ts
/**
 * Reads ALL rows of a query by walking its pages (Supabase caps one response
 * at ~1000 rows). Returns whether the safety cap was hit, so screens can warn
 * instead of silently showing incomplete data.
 */
export type Page<T> = { data: T[] | null; error: unknown };

export type AllRows<T> = { rows: T[]; truncated: boolean };

export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<Page<T>>,
  opts: { pageSize?: number; maxRows?: number } = {},
): Promise<AllRows<T> | null> {
  const pageSize = opts.pageSize ?? 1000;
  const maxRows = opts.maxRows ?? 10_000;
  const rows: T[] = [];
  for (let from = 0; from < maxRows; from += pageSize) {
    const to = Math.min(from + pageSize, maxRows) - 1;
    const { data, error } = await page(from, to);
    if (error || !data) return null;
    rows.push(...data);
    if (data.length < to - from + 1) return { rows, truncated: false };
  }
  // The last page was full: there may be more than the cap.
  return { rows, truncated: true };
}
```

---

## 3. Veritabanı (migration)

### `supabase/migrations/20261128000200_operations_samples_lab.sql`

```sql
-- =====================================================================
-- BetonIQ - Migration 0200: customers/operations, samples, laboratory
-- ---------------------------------------------------------------------
-- Sample model (mandatory distinction):
--   samples           = a sample SET taken from a delivery / pour / client
--   sample_specimens  = individual cubes / cylinders / cores of a sample
--   test_sessions     = a testing occasion of a sample (e.g. 7-day, 28-day)
--   test_results      = individual measurements inside a session
--   sample_events     = append-only history of a sample
-- Raw laboratory measurements (raw_measurements) are stored separately
-- from calculated values (calc_*), together with calculation method+version.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------
create table public.customers (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies (id) on delete restrict,
  customer_type text not null default 'corporate'
                check (customer_type in ('corporate', 'individual', 'public_institution')),
  name          text not null check (char_length(btrim(name)) between 2 and 300),
  tax_number    text check (tax_number is null or tax_number ~ '^[0-9]{10,11}$'),
  tax_office    text check (tax_office is null or char_length(tax_office) <= 120),
  contact_name  text check (contact_name is null or char_length(contact_name) <= 200),
  phone         text check (phone is null or char_length(phone) <= 30),
  email         text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  address       text check (address is null or char_length(address) <= 500),
  city          text check (city is null or char_length(city) <= 80),
  district      text check (district is null or char_length(district) <= 80),
  notes         text check (notes is null or char_length(notes) <= 2000),
  is_active     boolean not null default true,
  deleted_at    timestamptz,
  deleted_by    uuid references public.profiles (id) on delete restrict,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references public.profiles (id) on delete restrict,
  updated_by    uuid references public.profiles (id) on delete restrict,
  constraint customers_company_id_id_key unique (company_id, id)
);
create unique index customers_tax_number_key
  on public.customers (company_id, tax_number)
  where tax_number is not null and deleted_at is null;
create index customers_company_name_idx on public.customers (company_id, name);

alter table public.memberships
  add constraint memberships_customer_fk foreign key (company_id, customer_id)
  references public.customers (company_id, id) on delete restrict;

-- ---------------------------------------------------------------------
-- Projects (construction sites)
-- ---------------------------------------------------------------------
create table public.projects (
  id                       uuid primary key default gen_random_uuid(),
  company_id               uuid not null references public.companies (id) on delete restrict,
  customer_id              uuid not null,
  code                     text check (code is null or char_length(code) <= 40),
  name                     text not null check (char_length(btrim(name)) between 2 and 300),
  address                  text check (address is null or char_length(address) <= 500),
  city                     text check (city is null or char_length(city) <= 80),
  district                 text check (district is null or char_length(district) <= 80),
  parcel_info              text check (parcel_info is null or char_length(parcel_info) <= 200),
  building_permit_no       text check (building_permit_no is null or char_length(building_permit_no) <= 80),
  building_inspection_firm text check (building_inspection_firm is null or char_length(building_inspection_firm) <= 200),
  start_date               date,
  end_date                 date,
  is_active                boolean not null default true,
  deleted_at               timestamptz,
  deleted_by               uuid references public.profiles (id) on delete restrict,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  created_by               uuid references public.profiles (id) on delete restrict,
  updated_by               uuid references public.profiles (id) on delete restrict,
  constraint projects_company_id_id_key unique (company_id, id),
  constraint projects_company_customer_id_key unique (company_id, customer_id, id),
  constraint projects_customer_fk foreign key (company_id, customer_id)
    references public.customers (company_id, id) on delete restrict,
  constraint projects_dates_check check (end_date is null or start_date is null or end_date >= start_date)
);
create unique index projects_code_key on public.projects (company_id, code) where code is not null and deleted_at is null;
create index projects_customer_idx on public.projects (customer_id);

-- ---------------------------------------------------------------------
-- Deliveries (dispatch notes / irsaliye)
-- ---------------------------------------------------------------------
create table public.deliveries (
  id                uuid primary key default gen_random_uuid(),
  company_id        uuid not null references public.companies (id) on delete restrict,
  plant_id          uuid not null,
  customer_id       uuid not null,
  project_id        uuid,
  delivery_no       text not null check (char_length(btrim(delivery_no)) between 1 and 60),
  delivered_at      timestamptz not null,
  concrete_class    text check (concrete_class is null or concrete_class ~ '^C[0-9]{1,3}/[0-9]{1,3}$'),
  consistency_class text check (consistency_class is null or consistency_class ~ '^S[1-5]$'),
  quantity_m3       numeric(8, 2) check (quantity_m3 is null or (quantity_m3 > 0 and quantity_m3 < 1000)),
  truck_plate       text check (truck_plate is null or char_length(truck_plate) <= 20),
  driver_name       text check (driver_name is null or char_length(driver_name) <= 200),
  pump_used         boolean,
  status            text not null default 'delivered'
                    check (status in ('planned', 'dispatched', 'delivered', 'cancelled')),
  notes             text check (notes is null or char_length(notes) <= 2000),
  deleted_at        timestamptz,
  deleted_by        uuid references public.profiles (id) on delete restrict,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid references public.profiles (id) on delete restrict,
  updated_by        uuid references public.profiles (id) on delete restrict,
  constraint deliveries_company_id_id_key unique (company_id, id),
  constraint deliveries_company_no_key unique (company_id, delivery_no),
  constraint deliveries_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint deliveries_customer_fk foreign key (company_id, customer_id)
    references public.customers (company_id, id) on delete restrict,
  -- the project must belong to the same customer of the same company
  constraint deliveries_project_fk foreign key (company_id, customer_id, project_id)
    references public.projects (company_id, customer_id, id) on delete restrict
);
create index deliveries_company_date_idx on public.deliveries (company_id, delivered_at desc);
create index deliveries_plant_idx on public.deliveries (plant_id);
create index deliveries_customer_idx on public.deliveries (customer_id);
create index deliveries_project_idx on public.deliveries (project_id);

-- ---------------------------------------------------------------------
-- Configurable numbering (samples, nonconformities)
-- format tokens: {PREFIX} {YYYY} {YY} {SEQ}
-- ---------------------------------------------------------------------
create table public.number_sequences (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies (id) on delete restrict,
  plant_id      uuid,
  scope         text not null check (scope in ('sample', 'nonconformity')),
  prefix        text not null check (prefix ~ '^[A-Z0-9-]{1,12}$'),
  format        text not null default '{PREFIX}-{YYYY}-{SEQ}'
                check (strpos(format, '{SEQ}') > 0 and char_length(format) <= 60),
  padding       integer not null default 5 check (padding between 1 and 10),
  reset_policy  text not null default 'yearly' check (reset_policy in ('never', 'yearly')),
  current_year  integer,
  current_value bigint not null default 0 check (current_value >= 0),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references public.profiles (id) on delete restrict,
  updated_by    uuid references public.profiles (id) on delete restrict,
  constraint number_sequences_company_id_id_key unique (company_id, id),
  constraint number_sequences_scope_key unique nulls not distinct (company_id, plant_id, scope),
  constraint number_sequences_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict
);
comment on table public.number_sequences is 'Configurable document numbering. A plant-specific row overrides the company-wide row (plant_id is null).';

create or replace function private.next_document_number(p_company_id uuid, p_plant_id uuid, p_scope text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seq   public.number_sequences%rowtype;
  v_tz    text;
  v_year  integer;
  v_value bigint;
  v_num   text;
begin
  -- Only callers that may create records of this scope (or trusted server roles).
  if auth.uid() is not null
     and not private.has_permission(p_company_id, case p_scope when 'sample' then 'samples.write' else 'quality.write' end) then
    raise exception 'Numara üretme yetkiniz yok.' using errcode = '42501';
  end if;

  select s.* into v_seq
  from public.number_sequences s
  where s.company_id = p_company_id
    and s.scope = p_scope
    and s.is_active
    and (s.plant_id = p_plant_id or s.plant_id is null)
  order by s.plant_id nulls last
  limit 1
  for update;

  if not found then
    insert into public.number_sequences (company_id, plant_id, scope, prefix)
    values (p_company_id, null, p_scope, case p_scope when 'sample' then 'NMN' else 'DOF' end)
    on conflict on constraint number_sequences_scope_key do nothing;

    select s.* into v_seq
    from public.number_sequences s
    where s.company_id = p_company_id and s.scope = p_scope and s.plant_id is null
    for update;
  end if;

  select cs.timezone into v_tz from public.company_settings cs where cs.company_id = p_company_id;
  v_year := extract(year from (now() at time zone coalesce(v_tz, 'Europe/Istanbul')))::integer;

  if v_seq.reset_policy = 'yearly' and v_seq.current_year is distinct from v_year then
    v_value := 1;
  else
    v_value := v_seq.current_value + 1;
  end if;

  update public.number_sequences
     set current_value = v_value, current_year = v_year
   where id = v_seq.id;

  v_num := v_value::text;
  if char_length(v_num) < v_seq.padding then
    v_num := lpad(v_num, v_seq.padding, '0');
  end if;

  return replace(replace(replace(replace(v_seq.format,
           '{PREFIX}', v_seq.prefix),
           '{YYYY}', v_year::text),
           '{YY}', right(v_year::text, 2)),
           '{SEQ}', v_num);
end;
$$;

-- ---------------------------------------------------------------------
-- Samples (sample sets)
-- ---------------------------------------------------------------------
create table public.samples (
  id                   uuid primary key default gen_random_uuid(),
  company_id           uuid not null references public.companies (id) on delete restrict,
  plant_id             uuid,
  sample_no            text not null check (char_length(btrim(sample_no)) between 1 and 60),
  sample_kind          text not null default 'concrete' check (sample_kind in ('concrete', 'core')),
  -- internal = taken by our own staff / own production; external = brought by / taken for a third party
  source_type          text not null default 'internal' check (source_type in ('internal', 'external')),
  external_source_name text check (external_source_name is null or char_length(external_source_name) <= 300),
  external_reference   text check (external_reference is null or char_length(external_reference) <= 120),
  customer_id          uuid,
  project_id           uuid,
  delivery_id          uuid,
  concrete_class       text check (concrete_class is null or concrete_class ~ '^C[0-9]{1,3}/[0-9]{1,3}$'),
  exposure_class       text check (exposure_class is null or char_length(exposure_class) <= 40),
  structural_element   text check (structural_element is null or char_length(structural_element) <= 200),
  sampled_at           timestamptz not null,
  sampled_by           uuid references public.profiles (id) on delete restrict,
  sampling_location    text check (sampling_location is null or char_length(sampling_location) <= 300),
  -- raw on-site readings at sampling time (slump, temperatures...) - never calculated values
  field_measurements   jsonb not null default '{}'::jsonb check (jsonb_typeof(field_measurements) = 'object'),
  status               text not null default 'registered'
                       check (status in ('registered', 'curing', 'in_testing', 'completed', 'cancelled')),
  notes                text check (notes is null or char_length(notes) <= 2000),
  deleted_at           timestamptz,
  deleted_by           uuid references public.profiles (id) on delete restrict,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references public.profiles (id) on delete restrict,
  updated_by           uuid references public.profiles (id) on delete restrict,
  constraint samples_company_id_id_key unique (company_id, id),
  constraint samples_company_no_key unique (company_id, sample_no),
  constraint samples_external_source_check
    check (source_type = 'internal' or external_source_name is not null),
  constraint samples_project_requires_customer check (project_id is null or customer_id is not null),
  constraint samples_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint samples_customer_fk foreign key (company_id, customer_id)
    references public.customers (company_id, id) on delete restrict,
  constraint samples_project_fk foreign key (company_id, customer_id, project_id)
    references public.projects (company_id, customer_id, id) on delete restrict,
  constraint samples_delivery_fk foreign key (company_id, delivery_id)
    references public.deliveries (company_id, id) on delete restrict
);
comment on table public.samples is 'A sample SET. Individual specimens live in sample_specimens; testing occasions in test_sessions.';
create index samples_company_date_idx on public.samples (company_id, sampled_at desc);
create index samples_plant_idx on public.samples (plant_id);
create index samples_customer_idx on public.samples (customer_id);
create index samples_project_idx on public.samples (project_id);
create index samples_delivery_idx on public.samples (delivery_id);
create index samples_status_idx on public.samples (company_id, status) where deleted_at is null;

create table public.sample_specimens (
  id                    uuid primary key default gen_random_uuid(),
  company_id            uuid not null references public.companies (id) on delete restrict,
  sample_id             uuid not null,
  specimen_no           integer not null check (specimen_no between 1 and 99),
  specimen_type         text not null default 'cube_150'
                        check (specimen_type in ('cube_150', 'cube_100', 'cylinder_150x300', 'cylinder_100x200', 'core', 'prism', 'other')),
  planned_test_age_days integer check (planned_test_age_days is null or planned_test_age_days between 1 and 365),
  curing_method         text check (curing_method is null or curing_method in ('water_tank', 'moist_room', 'field', 'other')),
  status                text not null default 'curing'
                        check (status in ('curing', 'ready', 'tested', 'discarded', 'lost')),
  notes                 text check (notes is null or char_length(notes) <= 1000),
  deleted_at            timestamptz,
  deleted_by            uuid references public.profiles (id) on delete restrict,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            uuid references public.profiles (id) on delete restrict,
  updated_by            uuid references public.profiles (id) on delete restrict,
  constraint sample_specimens_company_id_id_key unique (company_id, id),
  constraint sample_specimens_no_key unique (sample_id, specimen_no),
  constraint sample_specimens_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict
);

create table public.sample_events (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies (id) on delete restrict,
  sample_id   uuid not null,
  event_type  text not null check (event_type in (
                'created', 'status_changed', 'specimen_added', 'specimen_status_changed',
                'test_session_created', 'test_session_status_changed', 'result_revised',
                'ebis_recorded', 'document_attached', 'note')),
  event_at    timestamptz not null default now(),
  actor_id    uuid references public.profiles (id) on delete restrict,
  from_status text,
  to_status   text,
  payload     jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  note        text check (note is null or char_length(note) <= 2000),
  created_at  timestamptz not null default now(),
  constraint sample_events_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict
);
comment on table public.sample_events is 'Append-only sample history. System events are written by triggers; users may only add "note" events.';
create index sample_events_sample_idx on public.sample_events (sample_id, event_at);

-- ---------------------------------------------------------------------
-- Laboratory: devices, test methods, sessions, results, revisions
-- ---------------------------------------------------------------------
create table public.devices (
  id                            uuid primary key default gen_random_uuid(),
  company_id                    uuid not null references public.companies (id) on delete restrict,
  plant_id                      uuid,
  name                          text not null check (char_length(btrim(name)) between 2 and 200),
  device_type                   text not null check (device_type in (
                                  'compression_machine', 'scale', 'thermometer', 'slump_cone', 'air_meter',
                                  'sieve_set', 'oven', 'curing_tank', 'caliper', 'other')),
  manufacturer                  text check (manufacturer is null or char_length(manufacturer) <= 120),
  model                         text check (model is null or char_length(model) <= 120),
  serial_no                     text check (serial_no is null or char_length(serial_no) <= 120),
  asset_tag                     text check (asset_tag is null or char_length(asset_tag) <= 60),
  calibration_interval_months   integer check (calibration_interval_months is null or calibration_interval_months between 1 and 120),
  last_calibrated_on            date,
  calibration_due_on            date,
  calibration_certificate_document_id uuid,  -- FK added with documents
  status                        text not null default 'active' check (status in ('active', 'out_of_service', 'retired')),
  notes                         text check (notes is null or char_length(notes) <= 2000),
  deleted_at                    timestamptz,
  deleted_by                    uuid references public.profiles (id) on delete restrict,
  created_at                    timestamptz not null default now(),
  updated_at                    timestamptz not null default now(),
  created_by                    uuid references public.profiles (id) on delete restrict,
  updated_by                    uuid references public.profiles (id) on delete restrict,
  constraint devices_company_id_id_key unique (company_id, id),
  constraint devices_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint devices_calibration_dates_check
    check (calibration_due_on is null or last_calibrated_on is null or calibration_due_on >= last_calibrated_on)
);
create unique index devices_serial_key on public.devices (company_id, serial_no) where serial_no is not null and deleted_at is null;
create index devices_calibration_due_idx on public.devices (company_id, calibration_due_on) where status = 'active';

-- company_id NULL = global (system) method maintained by BetonIQ.
create table public.test_methods (
  id                  uuid primary key default gen_random_uuid(),
  company_id          uuid references public.companies (id) on delete restrict,
  code                text not null check (code ~ '^[A-Z0-9_.-]{2,40}$'),
  name                text not null check (char_length(btrim(name)) between 2 and 200),
  standard_reference  text check (standard_reference is null or char_length(standard_reference) <= 120),
  category            text not null check (category in ('fresh_concrete', 'hardened_concrete', 'aggregate', 'other')),
  result_unit         text check (result_unit is null or char_length(result_unit) <= 20),
  -- JSON description of the raw fields the method expects (UI/validation driven)
  raw_schema          jsonb not null default '{}'::jsonb check (jsonb_typeof(raw_schema) = 'object'),
  calculation_method  text check (calculation_method is null or calculation_method ~ '^[a-z0-9_]{2,60}$'),
  calculation_version text check (calculation_version is null or calculation_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references public.profiles (id) on delete restrict,
  updated_by          uuid references public.profiles (id) on delete restrict,
  constraint test_methods_code_key unique nulls not distinct (company_id, code)
);
comment on table public.test_methods is 'Test method catalog. company_id NULL rows are global system methods (read-only for tenants).';

insert into public.test_methods (company_id, code, name, standard_reference, category, result_unit, raw_schema, calculation_method, calculation_version) values
  (null, 'CONC_COMPRESSIVE', 'Beton basınç dayanımı', 'TS EN 12390-3', 'hardened_concrete', 'MPa',
   '{"fields":[{"key":"max_load_kn","unit":"kN","required":true},{"key":"length_mm","unit":"mm"},{"key":"width_mm","unit":"mm"},{"key":"height_mm","unit":"mm"},{"key":"diameter_mm","unit":"mm"},{"key":"mass_g","unit":"g"},{"key":"failure_type","type":"text"}]}',
   'compressive_strength', '1.0.0'),
  (null, 'CONC_SLUMP', 'Taze beton çökme (slump) deneyi', 'TS EN 12350-2', 'fresh_concrete', 'mm',
   '{"fields":[{"key":"slump_mm","unit":"mm","required":true}]}', 'direct_reading', '1.0.0'),
  (null, 'CONC_AIR', 'Taze beton hava içeriği', 'TS EN 12350-7', 'fresh_concrete', '%',
   '{"fields":[{"key":"air_content_pct","unit":"%","required":true}]}', 'direct_reading', '1.0.0'),
  (null, 'CONC_FRESH_DENSITY', 'Taze beton birim hacim kütlesi', 'TS EN 12350-6', 'fresh_concrete', 'kg/m³',
   '{"fields":[{"key":"container_mass_kg","unit":"kg","required":true},{"key":"filled_mass_kg","unit":"kg","required":true},{"key":"container_volume_m3","unit":"m³","required":true}]}',
   'fresh_density', '1.0.0'),
  (null, 'CONC_TEMPERATURE', 'Taze beton sıcaklığı', null, 'fresh_concrete', '°C',
   '{"fields":[{"key":"concrete_temp_c","unit":"°C","required":true},{"key":"ambient_temp_c","unit":"°C"}]}', 'direct_reading', '1.0.0'),
  (null, 'AGG_SIEVE', 'Agrega elek analizi', 'TS EN 933-1', 'aggregate', '%',
   '{"fields":[{"key":"sieves","type":"array","required":true},{"key":"dry_mass_g","unit":"g","required":true}]}', 'sieve_passing', '1.0.0'),
  (null, 'AGG_WATER_ABSORPTION', 'Agrega su emme ve tane yoğunluğu', 'TS EN 1097-6', 'aggregate', '%',
   '{"fields":[{"key":"ssd_mass_g","unit":"g","required":true},{"key":"dry_mass_g","unit":"g","required":true}]}', 'water_absorption', '1.0.0'),
  (null, 'AGG_FINES', 'Agrega ince madde içeriği', 'TS EN 933-1', 'aggregate', '%',
   '{"fields":[{"key":"initial_dry_mass_g","unit":"g","required":true},{"key":"washed_dry_mass_g","unit":"g","required":true}]}', 'fines_content', '1.0.0');

create table public.test_sessions (
  id                 uuid primary key default gen_random_uuid(),
  company_id         uuid not null references public.companies (id) on delete restrict,
  plant_id           uuid,
  sample_id          uuid not null,
  test_method_id     uuid not null references public.test_methods (id) on delete restrict,
  device_id          uuid,
  test_age_days      integer check (test_age_days is null or test_age_days between 0 and 365),
  planned_on         date,
  tested_at          timestamptz,
  tested_by          uuid references public.profiles (id) on delete restrict,
  status             text not null default 'planned'
                     check (status in ('planned', 'in_progress', 'completed', 'approved', 'cancelled')),
  approved_by        uuid references public.profiles (id) on delete restrict,
  approved_at        timestamptz,
  ambient_conditions jsonb not null default '{}'::jsonb check (jsonb_typeof(ambient_conditions) = 'object'),
  notes              text check (notes is null or char_length(notes) <= 2000),
  deleted_at         timestamptz,
  deleted_by         uuid references public.profiles (id) on delete restrict,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid references public.profiles (id) on delete restrict,
  updated_by         uuid references public.profiles (id) on delete restrict,
  constraint test_sessions_company_id_id_key unique (company_id, id),
  constraint test_sessions_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict,
  constraint test_sessions_device_fk foreign key (company_id, device_id)
    references public.devices (company_id, id) on delete restrict,
  constraint test_sessions_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint test_sessions_approval_check
    check (status <> 'approved' or (approved_by is not null and approved_at is not null))
);
comment on table public.test_sessions is 'A testing occasion of a sample (e.g. 7-day / 28-day compressive strength). A sample has many sessions.';
create index test_sessions_sample_idx on public.test_sessions (sample_id);
create index test_sessions_planned_idx on public.test_sessions (company_id, planned_on) where status in ('planned', 'in_progress');
create index test_sessions_method_idx on public.test_sessions (test_method_id);
create index test_sessions_device_idx on public.test_sessions (device_id);

create table public.test_results (
  id                  uuid primary key default gen_random_uuid(),
  company_id          uuid not null references public.companies (id) on delete restrict,
  test_session_id     uuid not null,
  sample_specimen_id  uuid,
  sequence_no         integer not null default 1 check (sequence_no between 1 and 999),
  -- RAW measurements exactly as read from the instrument / operator
  raw_measurements    jsonb not null check (jsonb_typeof(raw_measurements) = 'object'),
  measured_at         timestamptz,
  -- CALCULATED values, always reproducible from raw + method/version
  calc_value          numeric,
  calc_unit           text check (calc_unit is null or char_length(calc_unit) <= 20),
  calc_details        jsonb check (calc_details is null or jsonb_typeof(calc_details) = 'object'),
  calculation_method  text check (calculation_method is null or calculation_method ~ '^[a-z0-9_]{2,60}$'),
  calculation_version text check (calculation_version is null or calculation_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  calculated_at       timestamptz,
  status              text not null default 'draft' check (status in ('draft', 'final', 'invalidated')),
  invalidation_reason text check (invalidation_reason is null or char_length(invalidation_reason) <= 1000),
  revision_no         integer not null default 1 check (revision_no >= 1),
  -- Transient: reason for the change being written. Moved into test_result_revisions
  -- by trigger and cleared. Mandatory when changing a non-draft result.
  change_reason       text check (change_reason is null or char_length(change_reason) <= 1000),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references public.profiles (id) on delete restrict,
  updated_by          uuid references public.profiles (id) on delete restrict,
  constraint test_results_company_id_id_key unique (company_id, id),
  constraint test_results_sequence_key unique (test_session_id, sequence_no),
  constraint test_results_session_fk foreign key (company_id, test_session_id)
    references public.test_sessions (company_id, id) on delete restrict,
  constraint test_results_specimen_fk foreign key (company_id, sample_specimen_id)
    references public.sample_specimens (company_id, id) on delete restrict,
  constraint test_results_calc_provenance_check
    check (calc_value is null or (calculation_method is not null and calculation_version is not null and calculated_at is not null)),
  constraint test_results_invalidation_check
    check (status <> 'invalidated' or invalidation_reason is not null)
);
comment on table public.test_results is 'Individual measurement of a test session. raw_measurements are kept separate from calc_* values; results are never hard-deleted (use status=invalidated).';
create index test_results_specimen_idx on public.test_results (sample_specimen_id);

create table public.test_result_revisions (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies (id) on delete restrict,
  test_result_id  uuid not null,
  revision_no     integer not null check (revision_no >= 1),
  previous_values jsonb not null,
  change_reason   text,
  changed_by      uuid references public.profiles (id) on delete restrict,
  changed_at      timestamptz not null default now(),
  constraint test_result_revisions_key unique (test_result_id, revision_no),
  constraint test_result_revisions_result_fk foreign key (company_id, test_result_id)
    references public.test_results (company_id, id) on delete restrict
);
comment on table public.test_result_revisions is 'Immutable history: snapshot of a test result BEFORE each change. Written only by trigger.';

-- ---------------------------------------------------------------------
-- Triggers: numbering, validation, history
-- ---------------------------------------------------------------------
create or replace function private.assign_sample_no()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.sample_no is null or btrim(new.sample_no) = '' then
    new.sample_no := private.next_document_number(new.company_id, new.plant_id, 'sample');
  end if;
  return new;
end;
$$;

create or replace function private.log_sample_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'samples' then
    if tg_op = 'INSERT' then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, to_status, payload)
      values (new.company_id, new.id, 'created', auth.uid(), new.status,
              jsonb_build_object('sample_no', new.sample_no, 'source_type', new.source_type));
    elsif new.status is distinct from old.status then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, from_status, to_status)
      values (new.company_id, new.id, 'status_changed', auth.uid(), old.status, new.status);
    end if;
  elsif tg_table_name = 'sample_specimens' then
    if tg_op = 'INSERT' then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, to_status, payload)
      values (new.company_id, new.sample_id, 'specimen_added', auth.uid(), new.status,
              jsonb_build_object('specimen_id', new.id, 'specimen_no', new.specimen_no, 'specimen_type', new.specimen_type));
    elsif new.status is distinct from old.status then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, from_status, to_status, payload)
      values (new.company_id, new.sample_id, 'specimen_status_changed', auth.uid(), old.status, new.status,
              jsonb_build_object('specimen_id', new.id, 'specimen_no', new.specimen_no));
    end if;
  elsif tg_table_name = 'test_sessions' then
    if tg_op = 'INSERT' then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, to_status, payload)
      values (new.company_id, new.sample_id, 'test_session_created', auth.uid(), new.status,
              jsonb_build_object('test_session_id', new.id, 'test_method_id', new.test_method_id, 'test_age_days', new.test_age_days));
    elsif new.status is distinct from old.status then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, from_status, to_status, payload)
      values (new.company_id, new.sample_id, 'test_session_status_changed', auth.uid(), old.status, new.status,
              jsonb_build_object('test_session_id', new.id));
    end if;
  end if;
  return null;
end;
$$;

-- test_sessions.test_method_id must be global or belong to the same company.
create or replace function private.validate_test_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_method_company uuid;
begin
  select tm.company_id into v_method_company from public.test_methods tm where tm.id = new.test_method_id;
  if v_method_company is not null and v_method_company <> new.company_id then
    raise exception 'Deney metodu başka bir şirkete ait.' using errcode = '23503';
  end if;
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status <> 'approved')
     and auth.uid() is not null and not private.has_permission(new.company_id, 'lab.approve') then
    raise exception 'Deney onaylama yetkiniz yok.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- A result's specimen must belong to the session's sample.
create or replace function private.validate_test_result()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sample_specimen_id is not null and not exists (
       select 1
       from public.test_sessions ts
       join public.sample_specimens sp on sp.sample_id = ts.sample_id
       where ts.id = new.test_session_id and sp.id = new.sample_specimen_id
     ) then
    raise exception 'Numune örneği, deney oturumunun numunesine ait değil.' using errcode = '23503';
  end if;
  return new;
end;
$$;

-- Every change to measured/calculated data of a result is preserved.
create or replace function private.record_test_result_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (old.raw_measurements, old.measured_at, old.calc_value, old.calc_unit, old.calc_details,
      old.calculation_method, old.calculation_version, old.status, old.sample_specimen_id,
      old.sequence_no, old.invalidation_reason)
     is distinct from
     (new.raw_measurements, new.measured_at, new.calc_value, new.calc_unit, new.calc_details,
      new.calculation_method, new.calculation_version, new.status, new.sample_specimen_id,
      new.sequence_no, new.invalidation_reason) then

    if old.status <> 'draft' and coalesce(btrim(new.change_reason), '') = '' then
      raise exception 'Kesinleşmiş bir deney sonucu değiştirilirken değişiklik gerekçesi (change_reason) zorunludur.'
        using errcode = '23514';
    end if;

    insert into public.test_result_revisions (company_id, test_result_id, revision_no, previous_values, change_reason, changed_by)
    values (old.company_id, old.id, old.revision_no, to_jsonb(old) - 'change_reason', nullif(btrim(new.change_reason), ''), auth.uid());

    new.revision_no := old.revision_no + 1;
  end if;
  new.change_reason := null;
  return new;
end;
$$;

create trigger tg_10_stamp before insert or update on public.customers
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.projects
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.deliveries
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.number_sequences
  for each row execute function private.stamp_row();

create trigger tg_10_stamp before insert or update on public.samples
  for each row execute function private.stamp_row();
create trigger tg_20_sample_no before insert on public.samples
  for each row execute function private.assign_sample_no();
create trigger tg_70_event after insert or update of status on public.samples
  for each row execute function private.log_sample_event();

create trigger tg_10_stamp before insert or update on public.sample_specimens
  for each row execute function private.stamp_row();
create trigger tg_70_event after insert or update of status on public.sample_specimens
  for each row execute function private.log_sample_event();

create trigger tg_10_stamp before insert or update on public.sample_events
  for each row execute function private.stamp_row();

create trigger tg_10_stamp before insert or update on public.devices
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.test_methods
  for each row execute function private.stamp_row();

create trigger tg_10_stamp before insert or update on public.test_sessions
  for each row execute function private.stamp_row();
create trigger tg_20_validate before insert or update on public.test_sessions
  for each row execute function private.validate_test_session();
create trigger tg_70_event after insert or update of status on public.test_sessions
  for each row execute function private.log_sample_event();

create trigger tg_10_stamp before insert or update on public.test_results
  for each row execute function private.stamp_row();
create trigger tg_20_validate before insert or update on public.test_results
  for each row execute function private.validate_test_result();
create trigger tg_30_revision before update on public.test_results
  for each row execute function private.record_test_result_revision();
```

### `supabase/migrations/20261128000300_aggregate_field_quality_system.sql`

```sql
-- =====================================================================
-- BetonIQ - Migration 0300: aggregate, field control, quality (DÖF),
-- documents, report branding, manual EBİS tracking, notifications, audit
-- =====================================================================

-- ---------------------------------------------------------------------
-- Aggregate
-- ---------------------------------------------------------------------
create table public.aggregate_sources (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies (id) on delete restrict,
  plant_id        uuid,
  name            text not null check (char_length(btrim(name)) between 2 and 200),
  supplier_name   text check (supplier_name is null or char_length(supplier_name) <= 200),
  quarry_location text check (quarry_location is null or char_length(quarry_location) <= 300),
  material_type   text not null check (material_type in ('natural_sand', 'crushed_sand', 'crushed_stone', 'gravel', 'filler', 'other')),
  size_fraction   text check (size_fraction is null or size_fraction ~ '^[0-9]{1,3}(\.[0-9])?-[0-9]{1,3}(\.[0-9])?$'),
  is_active       boolean not null default true,
  notes           text check (notes is null or char_length(notes) <= 2000),
  deleted_at      timestamptz,
  deleted_by      uuid references public.profiles (id) on delete restrict,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references public.profiles (id) on delete restrict,
  updated_by      uuid references public.profiles (id) on delete restrict,
  constraint aggregate_sources_company_id_id_key unique (company_id, id),
  constraint aggregate_sources_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict
);

create table public.aggregate_tests (
  id                  uuid primary key default gen_random_uuid(),
  company_id          uuid not null references public.companies (id) on delete restrict,
  plant_id            uuid,
  aggregate_source_id uuid not null,
  test_method_id      uuid not null references public.test_methods (id) on delete restrict,
  device_id           uuid,
  sample_ref          text check (sample_ref is null or char_length(sample_ref) <= 60),
  sampled_at          timestamptz,
  tested_at           timestamptz,
  tested_by           uuid references public.profiles (id) on delete restrict,
  raw_measurements    jsonb not null default '{}'::jsonb check (jsonb_typeof(raw_measurements) = 'object'),
  calc_results        jsonb check (calc_results is null or jsonb_typeof(calc_results) = 'object'),
  calculation_method  text check (calculation_method is null or calculation_method ~ '^[a-z0-9_]{2,60}$'),
  calculation_version text check (calculation_version is null or calculation_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  calculated_at       timestamptz,
  conformity          text not null default 'pending' check (conformity in ('pending', 'conforming', 'nonconforming')),
  status              text not null default 'draft' check (status in ('draft', 'final', 'invalidated')),
  notes               text check (notes is null or char_length(notes) <= 2000),
  deleted_at          timestamptz,
  deleted_by          uuid references public.profiles (id) on delete restrict,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references public.profiles (id) on delete restrict,
  updated_by          uuid references public.profiles (id) on delete restrict,
  constraint aggregate_tests_company_id_id_key unique (company_id, id),
  constraint aggregate_tests_source_fk foreign key (company_id, aggregate_source_id)
    references public.aggregate_sources (company_id, id) on delete restrict,
  constraint aggregate_tests_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint aggregate_tests_device_fk foreign key (company_id, device_id)
    references public.devices (company_id, id) on delete restrict,
  constraint aggregate_tests_calc_provenance_check
    check (calc_results is null or (calculation_method is not null and calculation_version is not null))
);
create index aggregate_tests_source_idx on public.aggregate_tests (aggregate_source_id, tested_at desc);

-- ---------------------------------------------------------------------
-- Field control
-- ---------------------------------------------------------------------
create table public.field_inspections (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies (id) on delete restrict,
  plant_id        uuid,
  project_id      uuid,
  delivery_id     uuid,
  sample_id       uuid,
  inspection_type text not null check (inspection_type in ('fresh_concrete', 'pour_supervision', 'curing', 'visual', 'other')),
  inspected_at    timestamptz not null,
  inspector_id    uuid references public.profiles (id) on delete restrict,
  -- raw readings taken on site (slump, temperature, ...)
  measurements    jsonb not null default '{}'::jsonb check (jsonb_typeof(measurements) = 'object'),
  result          text not null default 'observation' check (result in ('pass', 'fail', 'observation')),
  latitude        numeric(9, 6) check (latitude is null or latitude between -90 and 90),
  longitude       numeric(9, 6) check (longitude is null or longitude between -180 and 180),
  notes           text check (notes is null or char_length(notes) <= 2000),
  deleted_at      timestamptz,
  deleted_by      uuid references public.profiles (id) on delete restrict,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references public.profiles (id) on delete restrict,
  updated_by      uuid references public.profiles (id) on delete restrict,
  constraint field_inspections_company_id_id_key unique (company_id, id),
  constraint field_inspections_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint field_inspections_project_fk foreign key (company_id, project_id)
    references public.projects (company_id, id) on delete restrict,
  constraint field_inspections_delivery_fk foreign key (company_id, delivery_id)
    references public.deliveries (company_id, id) on delete restrict,
  constraint field_inspections_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict
);
create index field_inspections_company_date_idx on public.field_inspections (company_id, inspected_at desc);
create index field_inspections_project_idx on public.field_inspections (project_id);

-- ---------------------------------------------------------------------
-- Quality management: nonconformities (DÖF) & corrective actions
-- ---------------------------------------------------------------------
create table public.nonconformities (
  id                  uuid primary key default gen_random_uuid(),
  company_id          uuid not null references public.companies (id) on delete restrict,
  plant_id            uuid,
  nc_no               text not null check (char_length(btrim(nc_no)) between 1 and 60),
  title               text not null check (char_length(btrim(title)) between 3 and 300),
  description         text check (description is null or char_length(description) <= 5000),
  source_type         text not null check (source_type in (
                        'test_result', 'field_inspection', 'aggregate_test', 'customer_complaint', 'internal_audit', 'supplier', 'other')),
  sample_id           uuid,
  test_result_id      uuid,
  field_inspection_id uuid,
  aggregate_test_id   uuid,
  customer_id         uuid,
  severity            text not null default 'minor' check (severity in ('minor', 'major', 'critical')),
  status              text not null default 'open'
                      check (status in ('open', 'investigating', 'action_required', 'closed', 'cancelled')),
  root_cause          text check (root_cause is null or char_length(root_cause) <= 5000),
  detected_at         timestamptz not null default now(),
  detected_by         uuid references public.profiles (id) on delete restrict,
  closed_at           timestamptz,
  closed_by           uuid references public.profiles (id) on delete restrict,
  deleted_at          timestamptz,
  deleted_by          uuid references public.profiles (id) on delete restrict,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references public.profiles (id) on delete restrict,
  updated_by          uuid references public.profiles (id) on delete restrict,
  constraint nonconformities_company_id_id_key unique (company_id, id),
  constraint nonconformities_company_no_key unique (company_id, nc_no),
  constraint nonconformities_closed_check check (status <> 'closed' or closed_at is not null),
  constraint nonconformities_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint nonconformities_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict,
  constraint nonconformities_result_fk foreign key (company_id, test_result_id)
    references public.test_results (company_id, id) on delete restrict,
  constraint nonconformities_inspection_fk foreign key (company_id, field_inspection_id)
    references public.field_inspections (company_id, id) on delete restrict,
  constraint nonconformities_aggregate_test_fk foreign key (company_id, aggregate_test_id)
    references public.aggregate_tests (company_id, id) on delete restrict,
  constraint nonconformities_customer_fk foreign key (company_id, customer_id)
    references public.customers (company_id, id) on delete restrict
);
create index nonconformities_status_idx on public.nonconformities (company_id, status) where deleted_at is null;

create table public.corrective_actions (
  id                   uuid primary key default gen_random_uuid(),
  company_id           uuid not null references public.companies (id) on delete restrict,
  nonconformity_id     uuid not null,
  action_type          text not null default 'corrective' check (action_type in ('containment', 'corrective', 'preventive')),
  description          text not null check (char_length(btrim(description)) between 3 and 5000),
  responsible_user_id  uuid references public.profiles (id) on delete restrict,
  due_on               date,
  status               text not null default 'planned'
                       check (status in ('planned', 'in_progress', 'completed', 'verified', 'cancelled')),
  completed_at         timestamptz,
  effectiveness_notes  text check (effectiveness_notes is null or char_length(effectiveness_notes) <= 5000),
  verified_by          uuid references public.profiles (id) on delete restrict,
  verified_at          timestamptz,
  deleted_at           timestamptz,
  deleted_by           uuid references public.profiles (id) on delete restrict,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references public.profiles (id) on delete restrict,
  updated_by           uuid references public.profiles (id) on delete restrict,
  constraint corrective_actions_company_id_id_key unique (company_id, id),
  constraint corrective_actions_nc_fk foreign key (company_id, nonconformity_id)
    references public.nonconformities (company_id, id) on delete restrict,
  constraint corrective_actions_verified_check
    check (status <> 'verified' or (verified_by is not null and verified_at is not null))
);
create index corrective_actions_nc_idx on public.corrective_actions (nonconformity_id);
create index corrective_actions_responsible_idx on public.corrective_actions (responsible_user_id) where status in ('planned', 'in_progress');

create or replace function private.assign_nc_no()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.nc_no is null or btrim(new.nc_no) = '' then
    new.nc_no := private.next_document_number(new.company_id, new.plant_id, 'nonconformity');
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Documents (metadata for objects in private storage buckets)
-- ---------------------------------------------------------------------
create table public.documents (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies (id) on delete restrict,
  plant_id      uuid,
  bucket        text not null check (bucket in ('company-assets', 'documents')),
  storage_path  text not null check (char_length(storage_path) <= 1000),
  file_name     text not null check (char_length(btrim(file_name)) between 1 and 255),
  mime_type     text check (mime_type is null or char_length(mime_type) <= 120),
  size_bytes    bigint check (size_bytes is null or (size_bytes >= 0 and size_bytes <= 52428800)),
  checksum_sha256 text check (checksum_sha256 is null or checksum_sha256 ~ '^[0-9a-f]{64}$'),
  category      text not null default 'other' check (category in (
                  'logo', 'calibration_certificate', 'test_report', 'delivery_note', 'photo', 'nonconformity_evidence', 'other')),
  related_table text check (related_table is null or related_table in (
                  'samples', 'test_sessions', 'test_results', 'devices', 'deliveries', 'aggregate_tests',
                  'field_inspections', 'nonconformities', 'corrective_actions', 'report_runs', 'company_settings')),
  related_id    uuid,
  deleted_at    timestamptz,
  deleted_by    uuid references public.profiles (id) on delete restrict,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references public.profiles (id) on delete restrict,
  updated_by    uuid references public.profiles (id) on delete restrict,
  constraint documents_company_id_id_key unique (company_id, id),
  constraint documents_object_key unique (bucket, storage_path),
  -- objects must live inside the company's own folder: <company_id>/...
  constraint documents_path_scope check (starts_with(storage_path, company_id::text || '/')),
  constraint documents_related_pair check ((related_table is null) = (related_id is null)),
  constraint documents_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict
);
create index documents_related_idx on public.documents (related_table, related_id);

alter table public.devices
  add constraint devices_certificate_fk foreign key (company_id, calibration_certificate_document_id)
  references public.documents (company_id, id) on delete restrict;

-- ---------------------------------------------------------------------
-- Report branding foundation (PDF generation comes in a later milestone)
-- ---------------------------------------------------------------------
create table public.report_templates (
  id               uuid primary key default gen_random_uuid(),
  company_id       uuid not null references public.companies (id) on delete restrict,
  code             text not null check (code ~ '^[A-Z0-9_-]{2,40}$'),
  name             text not null check (char_length(btrim(name)) between 2 and 200),
  report_type      text not null check (report_type in (
                     'concrete_test_report', 'sample_receipt', 'delivery_report', 'aggregate_test_report',
                     'field_inspection_report', 'nonconformity_report', 'general')),
  title            text check (title is null or char_length(title) <= 200),
  subtitle         text check (subtitle is null or char_length(subtitle) <= 300),
  header_text      text check (header_text is null or char_length(header_text) <= 2000),
  footer_text      text check (footer_text is null or char_length(footer_text) <= 2000),
  -- NULL = inherit company_settings.signatory_labels
  signatory_labels jsonb check (signatory_labels is null or (jsonb_typeof(signatory_labels) = 'array' and jsonb_array_length(signatory_labels) <= 6)),
  -- colors, logo position, fonts ...; NULL keys inherit company_settings
  branding         jsonb not null default '{}'::jsonb check (jsonb_typeof(branding) = 'object'),
  layout           jsonb not null default '{}'::jsonb check (jsonb_typeof(layout) = 'object'),
  version          integer not null default 1 check (version >= 1),
  is_default       boolean not null default false,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid references public.profiles (id) on delete restrict,
  updated_by       uuid references public.profiles (id) on delete restrict,
  constraint report_templates_company_id_id_key unique (company_id, id),
  constraint report_templates_code_key unique (company_id, code)
);
create unique index report_templates_one_default
  on public.report_templates (company_id, report_type) where is_default and is_active;

create table public.report_runs (
  id                 uuid primary key default gen_random_uuid(),
  company_id         uuid not null references public.companies (id) on delete restrict,
  report_template_id uuid not null,
  template_version   integer not null,
  -- frozen copy of template + branding used, so the output can be reproduced/audited
  template_snapshot  jsonb not null default '{}'::jsonb check (jsonb_typeof(template_snapshot) = 'object'),
  subject_table      text check (subject_table is null or subject_table in (
                       'samples', 'test_sessions', 'deliveries', 'aggregate_tests', 'field_inspections', 'nonconformities')),
  subject_id         uuid,
  parameters         jsonb not null default '{}'::jsonb check (jsonb_typeof(parameters) = 'object'),
  status             text not null default 'queued' check (status in ('queued', 'rendering', 'succeeded', 'failed', 'cancelled')),
  output_document_id uuid,
  error_message      text check (error_message is null or char_length(error_message) <= 2000),
  started_at         timestamptz,
  completed_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid references public.profiles (id) on delete restrict,
  updated_by         uuid references public.profiles (id) on delete restrict,
  constraint report_runs_company_id_id_key unique (company_id, id),
  constraint report_runs_template_fk foreign key (company_id, report_template_id)
    references public.report_templates (company_id, id) on delete restrict,
  constraint report_runs_output_fk foreign key (company_id, output_document_id)
    references public.documents (company_id, id) on delete restrict,
  constraint report_runs_subject_pair check ((subject_table is null) = (subject_id is null))
);
create index report_runs_company_date_idx on public.report_runs (company_id, created_at desc);

-- ---------------------------------------------------------------------
-- EBİS - MANUAL tracking only. There is NO integration with the official
-- EBİS system; these rows only record what staff entered there by hand.
-- ---------------------------------------------------------------------
create table public.ebis_records (
  id               uuid primary key default gen_random_uuid(),
  company_id       uuid not null references public.companies (id) on delete restrict,
  sample_id        uuid not null,
  ebis_reference   text not null check (char_length(btrim(ebis_reference)) between 1 and 100),
  transaction_type text not null check (transaction_type in (
                     'sample_registration', 'test_result_entry', 'result_correction', 'cancellation', 'other')),
  transaction_date date not null,
  status           text not null default 'recorded' check (status in ('pending', 'recorded', 'rejected', 'cancelled')),
  notes            text check (notes is null or char_length(notes) <= 2000),
  created_by       uuid not null references public.profiles (id) on delete restrict,
  updated_by       uuid references public.profiles (id) on delete restrict,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint ebis_records_company_id_id_key unique (company_id, id),
  constraint ebis_records_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict
);
comment on table public.ebis_records is
  'Manuel EBİS takip kaydı. Resmi EBİS sistemi ile otomatik entegrasyon veya bağlantı YOKTUR; kullanıcı EBİS üzerinde yaptığı işlemi elle kaydeder.';
create index ebis_records_sample_idx on public.ebis_records (sample_id);
create index ebis_records_company_date_idx on public.ebis_records (company_id, transaction_date desc);

create or replace function private.log_ebis_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sample_events (company_id, sample_id, event_type, actor_id, payload)
  values (new.company_id, new.sample_id, 'ebis_recorded', auth.uid(),
          jsonb_build_object('ebis_record_id', new.id, 'ebis_reference', new.ebis_reference,
                             'transaction_type', new.transaction_type, 'status', new.status));
  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- Notifications (written by server-side processes)
-- ---------------------------------------------------------------------
create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references public.companies (id) on delete restrict,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  category     text not null default 'system' check (category in (
                 'calibration_due', 'test_due', 'nonconformity', 'report_ready', 'system', 'other')),
  title        text not null check (char_length(btrim(title)) between 1 and 200),
  body         text check (body is null or char_length(body) <= 2000),
  link_path    text check (link_path is null or (char_length(link_path) <= 500 and link_path like '/%')),
  data         jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id) where read_at is null;

-- ---------------------------------------------------------------------
-- Audit log (append-only, written by trigger only)
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id             uuid primary key default gen_random_uuid(),
  company_id     uuid,          -- intentionally no FK: history must outlive any record
  user_id        uuid,
  actor_role     text,
  table_name     text not null,
  record_id      uuid,
  action         text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_values     jsonb,
  new_values     jsonb,
  changed_fields text[],
  occurred_at    timestamptz not null default now()
);
comment on table public.audit_logs is 'Append-only audit trail of critical tables. For UPDATE only changed columns are stored in old_values/new_values.';
create index audit_logs_company_time_idx on public.audit_logs (company_id, occurred_at desc);
create index audit_logs_record_idx on public.audit_logs (table_name, record_id);
create index audit_logs_user_idx on public.audit_logs (user_id, occurred_at desc);

create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old     jsonb;
  v_new     jsonb;
  v_row     jsonb;
  v_changed text[];
  v_role    text;
begin
  if tg_op in ('UPDATE', 'DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT', 'UPDATE') then v_new := to_jsonb(new); end if;
  v_row := coalesce(v_new, v_old);

  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key)
      into v_changed
      from jsonb_each(v_new) n
     where n.value is distinct from (v_old -> n.key)
       and n.key not in ('updated_at', 'updated_by')
       -- counter increments of numbering sequences are not audit-worthy
       and not (tg_table_name = 'number_sequences' and n.key in ('current_value', 'current_year'));
    if v_changed is null then
      return null;  -- nothing meaningful changed
    end if;
    select jsonb_object_agg(k, v_old -> k), jsonb_object_agg(k, v_new -> k)
      into v_old, v_new
      from unnest(v_changed) as k;
  end if;

  v_role := nullif(current_setting('role', true), 'none');

  insert into public.audit_logs (company_id, user_id, actor_role, table_name, record_id, action, old_values, new_values, changed_fields)
  values (
    case when tg_table_name = 'companies' then (v_row ->> 'id')::uuid else (v_row ->> 'company_id')::uuid end,
    auth.uid(),
    coalesce(v_role, session_user::text),
    tg_table_name,
    (v_row ->> 'id')::uuid,
    tg_op,
    v_old,
    v_new,
    v_changed
  );
  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------
create trigger tg_10_stamp before insert or update on public.aggregate_sources
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.aggregate_tests
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.field_inspections
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.nonconformities
  for each row execute function private.stamp_row();
create trigger tg_20_nc_no before insert on public.nonconformities
  for each row execute function private.assign_nc_no();
create trigger tg_10_stamp before insert or update on public.corrective_actions
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.documents
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.report_templates
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.report_runs
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.ebis_records
  for each row execute function private.stamp_row();
create trigger tg_70_event after insert on public.ebis_records
  for each row execute function private.log_ebis_event();

-- Append-only history tables
create trigger tg_00_append_only before update or delete on public.audit_logs
  for each row execute function private.prevent_mutation();
create trigger tg_00_append_only before update or delete on public.test_result_revisions
  for each row execute function private.prevent_mutation();
create trigger tg_00_append_only before update or delete on public.sample_events
  for each row execute function private.prevent_mutation();
-- TRUNCATE bypasses row triggers; block it at statement level too.
create trigger tg_00_no_truncate before truncate on public.audit_logs
  for each statement execute function private.prevent_mutation();
create trigger tg_00_no_truncate before truncate on public.test_result_revisions
  for each statement execute function private.prevent_mutation();
create trigger tg_00_no_truncate before truncate on public.sample_events
  for each statement execute function private.prevent_mutation();

-- Critical records: never hard-deleted (soft delete / invalidate / cancel instead)
do $$
declare
  t text;
begin
  foreach t in array array[
    'customers', 'projects', 'deliveries', 'samples', 'sample_specimens', 'test_sessions', 'test_results',
    'devices', 'aggregate_sources', 'aggregate_tests', 'field_inspections', 'nonconformities',
    'corrective_actions', 'documents', 'report_runs', 'ebis_records'
  ] loop
    execute format(
      'create trigger tg_00_no_hard_delete before delete on public.%I for each row execute function private.prevent_hard_delete()', t);
  end loop;
end;
$$;

-- Audit trail on critical tables
do $$
declare
  t text;
begin
  foreach t in array array[
    'companies', 'plants', 'memberships', 'membership_plants', 'company_settings',
    'customers', 'projects', 'deliveries', 'number_sequences',
    'samples', 'sample_specimens', 'devices', 'test_methods', 'test_sessions', 'test_results',
    'aggregate_sources', 'aggregate_tests', 'field_inspections', 'nonconformities', 'corrective_actions',
    'documents', 'report_templates', 'report_runs', 'ebis_records'
  ] loop
    execute format(
      'create trigger tg_90_audit after insert or update or delete on public.%I for each row execute function private.audit_row_change()', t);
  end loop;
end;
$$;
```

### `supabase/migrations/20261130001100_aggregate_tests_m04.sql`

```sql
-- =====================================================================
-- BetonIQ - Migration 1100 (Milestone 04, first increment):
-- aggregate limits entered by the user, sieve analysis + methylene blue
-- methods, final-result lock with invalidation reason.
--
-- Limits are NEVER provided by the system: the user enters them on the
-- aggregate card (supplier declaration or own specification).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Aggregate card: limits and how often it should be tested
-- limits = { "sieve": [{"sizeMm": 4, "minPassingPct": 85, "maxPassingPct": 100}, ...],
--            "maxFinesPct": 16, "maxMbValue": 2 }
-- ---------------------------------------------------------------------
alter table public.aggregate_sources
  add column limits jsonb not null default '{}'::jsonb
    check (jsonb_typeof(limits) = 'object' and pg_column_size(limits) <= 8192),
  add column test_interval_days smallint
    check (test_interval_days is null or test_interval_days between 1 and 365);

comment on column public.aggregate_sources.limits is
  'User-entered limits (supplier declaration / own specification). The system never supplies default limits.';

-- ---------------------------------------------------------------------
-- Aggregate tests: "no limits entered" is its own outcome, invalidation reason
-- ---------------------------------------------------------------------
alter table public.aggregate_tests drop constraint aggregate_tests_conformity_check;
alter table public.aggregate_tests add constraint aggregate_tests_conformity_check
  check (conformity in ('pending', 'conforming', 'nonconforming', 'no_limits'));

alter table public.aggregate_tests
  add column invalidation_reason text
    check (invalidation_reason is null or char_length(invalidation_reason) <= 500);

create index aggregate_tests_company_tested_idx on public.aggregate_tests (company_id, tested_at desc);

-- ---------------------------------------------------------------------
-- Methods
-- ---------------------------------------------------------------------
update public.test_methods
   set name = 'Agrega elek analizi ve ince madde',
       raw_schema = '{"fields":[{"key":"dry_mass_g","unit":"g","required":true},{"key":"washed_dry_mass_g","unit":"g","required":true},{"key":"pan_mass_g","unit":"g","required":true},{"key":"retained","type":"array","required":true}]}',
       calculation_method = 'sieve_analysis',
       calculation_version = '1.0.0'
 where company_id is null and code = 'AGG_SIEVE';

-- Fines are now part of the sieve analysis.
update public.test_methods set is_active = false where company_id is null and code = 'AGG_FINES';

insert into public.test_methods (company_id, code, name, standard_reference, category, result_unit, raw_schema, calculation_method, calculation_version)
values (null, 'AGG_METHYLENE_BLUE', 'Agrega metilen mavisi', 'TS EN 933-9', 'aggregate', 'g/kg',
        '{"fields":[{"key":"sample_mass_g","unit":"g","required":true},{"key":"dye_volume_ml","unit":"ml","required":true}]}',
        'methylene_blue', '1.0.0');

-- ---------------------------------------------------------------------
-- Integrity: method must be an aggregate method of this company (or global);
-- a final result can only be invalidated (with a reason), never edited.
-- ---------------------------------------------------------------------
create or replace function private.guard_aggregate_test()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.test_methods m
     where m.id = new.test_method_id
       and m.category = 'aggregate'
       and (m.company_id is null or m.company_id = new.company_id)
  ) then
    raise exception 'Deney metodu bu şirkete ait değil veya agrega deneyi değil.' using errcode = '23503';
  end if;

  if tg_op = 'UPDATE' then
    if old.status = 'invalidated' then
      raise exception 'İptal edilmiş bir agrega deneyi değiştirilemez.' using errcode = '23514';
    end if;
    if old.status = 'final' and (
         new.status <> 'invalidated'
         or (old.raw_measurements, old.calc_results, old.conformity, old.aggregate_source_id, old.test_method_id,
             old.tested_at, old.sampled_at, old.sample_ref, old.plant_id, old.calculation_method,
             old.calculation_version, old.deleted_at)
            is distinct from
            (new.raw_measurements, new.calc_results, new.conformity, new.aggregate_source_id, new.test_method_id,
             new.tested_at, new.sampled_at, new.sample_ref, new.plant_id, new.calculation_method,
             new.calculation_version, new.deleted_at)
       ) then
      raise exception 'Kesinleşmiş bir agrega deneyi değiştirilemez; yalnızca gerekçe yazılarak iptal edilebilir.' using errcode = '23514';
    end if;
  end if;

  if new.status = 'invalidated' and coalesce(btrim(new.invalidation_reason), '') = '' then
    raise exception 'Deney iptal edilirken gerekçe zorunludur.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger tg_05_guard before insert or update on public.aggregate_tests
  for each row execute function private.guard_aggregate_test();
revoke execute on function private.guard_aggregate_test() from public, anon, authenticated;
```

### `supabase/migrations/20261130001300_samples_m06.sql`

```sql
-- =====================================================================
-- BetonIQ - Migration 1300: samples, field control and laboratory
-- (first web increment).
--
-- Customer / site / delivery note are kept as plain text on the sample for
-- now, so field staff without customers.write can register samples. They
-- will be linked to customer and delivery records in the delivery module.
-- =====================================================================
alter table public.samples
  add column customer_name    text check (customer_name is null or char_length(customer_name) <= 300),
  add column site_name        text check (site_name is null or char_length(site_name) <= 300),
  add column delivery_note_no text check (delivery_note_no is null or char_length(delivery_note_no) <= 60);

create index if not exists sample_specimens_sample_idx on public.sample_specimens (sample_id);
create index if not exists test_sessions_sample_idx on public.test_sessions (sample_id);
create index if not exists test_results_session_idx on public.test_results (test_session_id);

update public.test_methods
   set calculation_version = '2.0.0'
 where company_id is null and code = 'CONC_COMPRESSIVE';

-- ---------------------------------------------------------------------
-- Register a sample set and its specimens in ONE transaction.
-- SECURITY INVOKER: row level security of the caller applies to every insert.
-- p_specimens = [{"count": 3, "type": "cube_150", "age": 7}, ...]
-- ---------------------------------------------------------------------
create or replace function public.create_sample(p_sample jsonb, p_specimens jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id    uuid;
  v_row   jsonb;
  v_no    integer := 0;
  v_i     integer;
  v_count integer;
begin
  if jsonb_typeof(p_specimens) <> 'array' or jsonb_array_length(p_specimens) = 0 then
    raise exception 'En az bir numune örneği (küp/silindir) girilmelidir.' using errcode = '23514';
  end if;

  insert into public.samples (
    company_id, plant_id, sample_kind, concrete_class, structural_element, sampled_at, sampled_by,
    sampling_location, field_measurements, customer_name, site_name, delivery_note_no, notes, status)
  values (
    (p_sample ->> 'company_id')::uuid,
    nullif(p_sample ->> 'plant_id', '')::uuid,
    'concrete',
    nullif(p_sample ->> 'concrete_class', ''),
    nullif(p_sample ->> 'structural_element', ''),
    (p_sample ->> 'sampled_at')::timestamptz,
    auth.uid(),
    nullif(p_sample ->> 'sampling_location', ''),
    coalesce(p_sample -> 'field_measurements', '{}'::jsonb),
    nullif(p_sample ->> 'customer_name', ''),
    nullif(p_sample ->> 'site_name', ''),
    nullif(p_sample ->> 'delivery_note_no', ''),
    nullif(p_sample ->> 'notes', ''),
    'curing')
  returning id into v_id;

  for v_row in select * from jsonb_array_elements(p_specimens) loop
    v_count := (v_row ->> 'count')::integer;
    if v_count is null or v_count < 1 or v_count > 12 then
      raise exception 'Her satırda 1 ile 12 arasında numune örneği olmalıdır.' using errcode = '23514';
    end if;
    for v_i in 1 .. v_count loop
      v_no := v_no + 1;
      insert into public.sample_specimens (company_id, sample_id, specimen_no, specimen_type, planned_test_age_days, curing_method, status)
      values ((p_sample ->> 'company_id')::uuid, v_id, v_no, v_row ->> 'type', (v_row ->> 'age')::integer,
              coalesce(nullif(v_row ->> 'curing', ''), 'water_tank'), 'curing');
    end loop;
  end loop;
  return v_id;
end;
$$;
revoke execute on function public.create_sample(jsonb, jsonb) from public, anon;
grant execute on function public.create_sample(jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- Record the compressive tests of one sample at one age in ONE transaction.
-- Values are calculated by the app (packages/calculations, versioned) and
-- stored with raw readings. SECURITY INVOKER: RLS applies.
-- p_results = [{"specimen_id": "...", "raw": {...}, "value": 36.1, "details": {...}}, ...]
-- ---------------------------------------------------------------------
create or replace function public.record_compressive_tests(
  p_sample_id  uuid,
  p_age_days   integer,
  p_tested_at  timestamptz,
  p_method     text,
  p_version    text,
  p_results    jsonb,
  p_notes      text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sample  public.samples%rowtype;
  v_method  uuid;
  v_session uuid;
  v_row     jsonb;
  v_seq     integer := 0;
begin
  select * into v_sample from public.samples where id = p_sample_id and deleted_at is null;
  if not found then
    raise exception 'Numune bulunamadı.' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_results) <> 'array' or jsonb_array_length(p_results) = 0 then
    raise exception 'En az bir kırım sonucu girilmelidir.' using errcode = '23514';
  end if;
  select id into v_method from public.test_methods where company_id is null and code = 'CONC_COMPRESSIVE';

  insert into public.test_sessions (company_id, plant_id, sample_id, test_method_id, test_age_days, planned_on, tested_at, tested_by, status, notes)
  values (v_sample.company_id, v_sample.plant_id, v_sample.id, v_method, p_age_days,
          (v_sample.sampled_at + make_interval(days => p_age_days))::date, p_tested_at, auth.uid(), 'completed', nullif(p_notes, ''))
  returning id into v_session;

  for v_row in select * from jsonb_array_elements(p_results) loop
    v_seq := v_seq + 1;
    if not exists (
      select 1 from public.sample_specimens sp
       where sp.id = (v_row ->> 'specimen_id')::uuid and sp.sample_id = v_sample.id and sp.status in ('curing', 'ready')
    ) then
      raise exception 'Numune örneği bu numuneye ait değil veya zaten kırılmış.' using errcode = '23514';
    end if;
    insert into public.test_results (company_id, test_session_id, sample_specimen_id, sequence_no, raw_measurements, measured_at,
                                     calc_value, calc_unit, calc_details, calculation_method, calculation_version, calculated_at, status)
    values (v_sample.company_id, v_session, (v_row ->> 'specimen_id')::uuid, v_seq, v_row -> 'raw', p_tested_at,
            (v_row ->> 'value')::numeric, 'MPa', v_row -> 'details', p_method, p_version, now(), 'final');
    update public.sample_specimens set status = 'tested' where id = (v_row ->> 'specimen_id')::uuid;
  end loop;

  update public.samples
     set status = case
                    when not exists (select 1 from public.sample_specimens sp
                                      where sp.sample_id = v_sample.id and sp.deleted_at is null and sp.status in ('curing', 'ready'))
                    then 'completed' else 'in_testing' end
   where id = v_sample.id and status <> 'cancelled';
  return v_session;
end;
$$;
revoke execute on function public.record_compressive_tests(uuid, integer, timestamptz, text, text, jsonb, text) from public, anon;
grant execute on function public.record_compressive_tests(uuid, integer, timestamptz, text, text, jsonb, text) to authenticated;
```

### `supabase/migrations/20261130001400_sample_truck.sql`

```sql
-- =====================================================================
-- BetonIQ - Migration 1400: truck plate and truck time on the sample
-- (owner's request, 2026-11-30).
-- =====================================================================
alter table public.samples
  add column truck_plate text check (truck_plate is null or char_length(truck_plate) <= 20),
  add column truck_time  time;

comment on column public.samples.truck_time is 'Time on the truck / delivery note (local time), entered on site.';

-- create_sample also stores the truck plate and time.
create or replace function public.create_sample(p_sample jsonb, p_specimens jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id    uuid;
  v_row   jsonb;
  v_no    integer := 0;
  v_i     integer;
  v_count integer;
begin
  if jsonb_typeof(p_specimens) <> 'array' or jsonb_array_length(p_specimens) = 0 then
    raise exception 'En az bir numune örneği (küp/silindir) girilmelidir.' using errcode = '23514';
  end if;

  insert into public.samples (
    company_id, plant_id, sample_kind, concrete_class, structural_element, sampled_at, sampled_by,
    sampling_location, field_measurements, customer_name, site_name, delivery_note_no, truck_plate, truck_time, notes, status)
  values (
    (p_sample ->> 'company_id')::uuid,
    nullif(p_sample ->> 'plant_id', '')::uuid,
    'concrete',
    nullif(p_sample ->> 'concrete_class', ''),
    nullif(p_sample ->> 'structural_element', ''),
    (p_sample ->> 'sampled_at')::timestamptz,
    auth.uid(),
    nullif(p_sample ->> 'sampling_location', ''),
    coalesce(p_sample -> 'field_measurements', '{}'::jsonb),
    nullif(p_sample ->> 'customer_name', ''),
    nullif(p_sample ->> 'site_name', ''),
    nullif(p_sample ->> 'delivery_note_no', ''),
    nullif(upper(btrim(p_sample ->> 'truck_plate')), ''),
    nullif(p_sample ->> 'truck_time', '')::time,
    nullif(p_sample ->> 'notes', ''),
    'curing')
  returning id into v_id;

  for v_row in select * from jsonb_array_elements(p_specimens) loop
    v_count := (v_row ->> 'count')::integer;
    if v_count is null or v_count < 1 or v_count > 12 then
      raise exception 'Her satırda 1 ile 12 arasında numune örneği olmalıdır.' using errcode = '23514';
    end if;
    for v_i in 1 .. v_count loop
      v_no := v_no + 1;
      insert into public.sample_specimens (company_id, sample_id, specimen_no, specimen_type, planned_test_age_days, curing_method, status)
      values ((p_sample ->> 'company_id')::uuid, v_id, v_no, v_row ->> 'type', (v_row ->> 'age')::integer,
              coalesce(nullif(v_row ->> 'curing', ''), 'water_tank'), 'curing');
    end loop;
  end loop;
  return v_id;
end;
$$;
```

### `supabase/migrations/20261201001900_sample_delivery_upsert.sql`

```sql
-- =====================================================================
-- BetonIQ - Migration 1900: a plant issues ~100 delivery notes a day;
-- only the sampled ones are recorded (owner, 2026-12-01). The delivery,
-- customer and site are created/linked FROM the sample entry.
--
-- p_sample.delivery = {
--   "delivery_no": "IRS-77", "customer_name": "...", "site_name": "...",
--   "recipe_id": "...", "truck_plate": "...", "departure": "08:40", "arrival": "09:25"
-- }
-- Customers and sites are matched by name, ignoring case and spaces, so
-- different spellings do not create duplicates (and do not split
-- conformity groups).
-- =====================================================================

create or replace function private.normalize_name(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  -- Turkish letters folded (I/ı/İ, ç, ğ, ö, ş, ü) so "ILICALI" and "ılıcalı" match.
  select nullif(lower(translate(regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g'),
                                'İIıÇçĞğÖöŞşÜü', 'iiiccggoossuu')), '');
$$;

-- Field staff may not hold customers.write / deliveries.write; the sample
-- permission is enough to record the delivery a sample was taken from.
create or replace function private.link_sample_delivery(p_company_id uuid, p_plant_id uuid, p_sampled_at timestamptz, p_delivery jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer uuid;
  v_project  uuid;
  v_delivery uuid;
  v_plant    uuid := p_plant_id;
  v_recipe   public.recipes%rowtype;
  v_day      date := (p_sampled_at at time zone 'Europe/Istanbul')::date;
  v_dep      timestamptz;
  v_arr      timestamptz;
  v_cname    text := nullif(btrim(p_delivery ->> 'customer_name'), '');
  v_sname    text := nullif(btrim(p_delivery ->> 'site_name'), '');
  v_no       text := nullif(btrim(p_delivery ->> 'delivery_no'), '');
begin
  if not private.has_permission(p_company_id, 'samples.write') then
    raise exception 'Bu işlem için yetkiniz yok veya aboneliğiniz salt okunur durumda.' using errcode = '42501';
  end if;

  if v_cname is not null then
    select c.id into v_customer from public.customers c
     where c.company_id = p_company_id and c.deleted_at is null
       and private.normalize_name(c.name) = private.normalize_name(v_cname)
     order by c.created_at limit 1;
    if v_customer is null then
      insert into public.customers (company_id, name, created_by) values (p_company_id, v_cname, auth.uid()) returning id into v_customer;
    end if;
  end if;

  if v_sname is not null and v_customer is not null then
    select p.id into v_project from public.projects p
     where p.company_id = p_company_id and p.customer_id = v_customer and p.deleted_at is null
       and private.normalize_name(p.name) = private.normalize_name(v_sname)
     order by p.created_at limit 1;
    if v_project is null then
      insert into public.projects (company_id, customer_id, name, created_by) values (p_company_id, v_customer, v_sname, auth.uid()) returning id into v_project;
    end if;
  end if;

  if nullif(p_delivery ->> 'recipe_id', '') is not null then
    select * into v_recipe from public.recipes r
     where r.id = (p_delivery ->> 'recipe_id')::uuid and r.company_id = p_company_id and r.deleted_at is null;
  end if;

  if v_no is not null and v_customer is not null then
    if v_plant is null then
      select pl.id into v_plant from public.plants pl where pl.company_id = p_company_id and pl.is_active order by pl.created_at limit 1;
    end if;
    if nullif(p_delivery ->> 'departure', '') is not null then
      v_dep := ((v_day + (p_delivery ->> 'departure')::time) at time zone 'Europe/Istanbul');
    else
      v_dep := p_sampled_at;
    end if;
    if nullif(p_delivery ->> 'arrival', '') is not null then
      v_arr := ((v_day + (p_delivery ->> 'arrival')::time) at time zone 'Europe/Istanbul');
      if v_arr < v_dep then v_arr := v_arr + interval '1 day'; end if;
    end if;

    select d.id into v_delivery from public.deliveries d
     where d.company_id = p_company_id and d.delivery_no = v_no and d.deleted_at is null;
    if v_delivery is null then
      insert into public.deliveries (company_id, plant_id, customer_id, project_id, recipe_id, delivery_no, delivered_at, arrived_at,
                                     concrete_class, consistency_class, truck_plate, status, created_by)
      values (p_company_id, v_plant, v_customer, v_project, v_recipe.id, v_no, v_dep, v_arr,
              coalesce(v_recipe.concrete_class, nullif(p_delivery ->> 'concrete_class', '')),
              coalesce(v_recipe.consistency_class, nullif(p_delivery ->> 'consistency_class', '')),
              nullif(upper(btrim(p_delivery ->> 'truck_plate')), ''), 'delivered', auth.uid())
      returning id into v_delivery;
    end if;
  end if;

  return jsonb_build_object('delivery_id', v_delivery, 'customer_id', v_customer, 'project_id', v_project);
end;
$$;
revoke execute on function private.link_sample_delivery(uuid, uuid, timestamptz, jsonb) from public, anon;
grant execute on function private.link_sample_delivery(uuid, uuid, timestamptz, jsonb) to authenticated;
revoke execute on function private.normalize_name(text) from public, anon;
grant execute on function private.normalize_name(text) to authenticated;

-- create_sample: optional p_sample.delivery object (see above); an existing
-- delivery_id still works.
create or replace function public.create_sample(p_sample jsonb, p_specimens jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id      uuid;
  v_row     jsonb;
  v_no      integer := 0;
  v_i       integer;
  v_count   integer;
  v_del     record;
  v_link    jsonb;
  v_company uuid := (p_sample ->> 'company_id')::uuid;
  v_tz      text := 'Europe/Istanbul';
  v_delivery_id uuid := nullif(p_sample ->> 'delivery_id', '')::uuid;
begin
  if jsonb_typeof(p_specimens) <> 'array' or jsonb_array_length(p_specimens) = 0 then
    raise exception 'En az bir numune örneği (küp/silindir) girilmelidir.' using errcode = '23514';
  end if;

  if jsonb_typeof(p_sample -> 'delivery') = 'object' then
    v_link := private.link_sample_delivery(v_company, nullif(p_sample ->> 'plant_id', '')::uuid,
                                           (p_sample ->> 'sampled_at')::timestamptz, p_sample -> 'delivery');
    v_delivery_id := coalesce(v_delivery_id, nullif(v_link ->> 'delivery_id', '')::uuid);
  end if;

  select null::uuid as id, null::uuid as plant_id, null::uuid as customer_id, null::uuid as project_id,
         null::text as delivery_no, null::text as truck_plate, null::text as concrete_class, null::text as consistency_class,
         null::timestamptz as delivered_at, null::timestamptz as arrived_at, null::text as customer_name, null::text as site_name
    into v_del;

  if v_delivery_id is not null then
    select d.id, d.plant_id, d.customer_id, d.project_id, d.delivery_no, d.truck_plate, d.concrete_class,
           d.consistency_class, d.delivered_at, d.arrived_at, c.name as customer_name, p.name as site_name
      into v_del
      from public.deliveries d
      join public.customers c on c.id = d.customer_id
      left join public.projects p on p.id = d.project_id
     where d.id = v_delivery_id and d.company_id = v_company and d.deleted_at is null;
    if not found then
      raise exception 'İrsaliye bulunamadı.' using errcode = 'P0002';
    end if;
  elsif v_link is not null then
    -- No delivery number: still use the customer / site cards for the names.
    select null::uuid, null::uuid, (v_link ->> 'customer_id')::uuid, nullif(v_link ->> 'project_id', '')::uuid,
           null::text, null::text, null::text, null::text, null::timestamptz, null::timestamptz,
           (select c.name from public.customers c where c.id = nullif(v_link ->> 'customer_id', '')::uuid),
           (select p.name from public.projects p where p.id = nullif(v_link ->> 'project_id', '')::uuid)
      into v_del;
  end if;

  insert into public.samples (
    company_id, plant_id, sample_kind, concrete_class, structural_element, sampled_at, sampled_by,
    sampling_location, field_measurements, customer_id, project_id, delivery_id, customer_name, site_name, delivery_note_no,
    truck_plate, truck_departure_time, truck_arrival_time, consistency_class, notes, status)
  values (
    v_company,
    coalesce(v_del.plant_id, nullif(p_sample ->> 'plant_id', '')::uuid),
    'concrete',
    coalesce(v_del.concrete_class, nullif(p_sample ->> 'concrete_class', '')),
    nullif(p_sample ->> 'structural_element', ''),
    (p_sample ->> 'sampled_at')::timestamptz,
    auth.uid(),
    nullif(p_sample ->> 'sampling_location', ''),
    coalesce(p_sample -> 'field_measurements', '{}'::jsonb),
    v_del.customer_id,
    v_del.project_id,
    v_del.id,
    coalesce(v_del.customer_name, nullif(p_sample ->> 'customer_name', '')),
    coalesce(v_del.site_name, nullif(p_sample ->> 'site_name', '')),
    coalesce(v_del.delivery_no, nullif(p_sample ->> 'delivery_note_no', '')),
    coalesce(v_del.truck_plate, nullif(upper(btrim(p_sample ->> 'truck_plate')), '')),
    coalesce((v_del.delivered_at at time zone v_tz)::time, nullif(p_sample ->> 'truck_departure_time', '')::time),
    coalesce((v_del.arrived_at at time zone v_tz)::time, nullif(p_sample ->> 'truck_arrival_time', '')::time),
    coalesce(v_del.consistency_class, nullif(p_sample ->> 'consistency_class', '')),
    nullif(p_sample ->> 'notes', ''),
    'curing')
  returning id into v_id;

  for v_row in select * from jsonb_array_elements(p_specimens) loop
    v_count := (v_row ->> 'count')::integer;
    if v_count is null or v_count < 1 or v_count > 12 then
      raise exception 'Her satırda 1 ile 12 arasında numune örneği olmalıdır.' using errcode = '23514';
    end if;
    for v_i in 1 .. v_count loop
      v_no := v_no + 1;
      insert into public.sample_specimens (company_id, sample_id, specimen_no, specimen_type, planned_test_age_days, curing_method, status)
      values (v_company, v_id, v_no, v_row ->> 'type', (v_row ->> 'age')::integer,
              coalesce(nullif(v_row ->> 'curing', ''), 'water_tank'), 'curing');
    end loop;
  end loop;
  return v_id;
end;
$$;
```

### `supabase/migrations/20261204002000_due_sample_groups.sql`

```sql
-- =====================================================================
-- BetonIQ - Migration 2000: due specimens are computed in the database
-- (technical audit item Y1). Lists capped at 1000 rows silently hid due
-- specimens at larger plants; this returns ONE row per (sample, test age)
-- that is not tested yet, filtered by due date, so the result stays small.
--
-- SECURITY INVOKER: row level security of the caller applies.
-- Due date = sampling day (Türkiye time) + planned test age in days.
-- =====================================================================
create or replace function public.due_sample_groups(p_company_id uuid, p_until date default null)
returns table (
  sample_id      uuid,
  sample_no      text,
  sampled_at     timestamptz,
  concrete_class text,
  customer_name  text,
  site_name      text,
  age_days       integer,
  due_on         date,
  specimen_count integer,
  specimens      jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select s.id,
         s.sample_no,
         s.sampled_at,
         s.concrete_class,
         s.customer_name,
         s.site_name,
         sp.planned_test_age_days,
         ((s.sampled_at at time zone 'Europe/Istanbul')::date + sp.planned_test_age_days),
         count(*)::integer,
         jsonb_agg(jsonb_build_object('id', sp.id, 'no', sp.specimen_no, 'type', sp.specimen_type) order by sp.specimen_no)
    from public.sample_specimens sp
    join public.samples s
      on s.id = sp.sample_id and s.deleted_at is null and s.status <> 'cancelled'
   where sp.company_id = p_company_id
     and sp.status in ('curing', 'ready')
     and sp.deleted_at is null
     and sp.planned_test_age_days is not null
   group by s.id, sp.planned_test_age_days
  having p_until is null
      or ((s.sampled_at at time zone 'Europe/Istanbul')::date + sp.planned_test_age_days) <= p_until
   order by 8, s.sample_no
   limit 5000;
$$;

revoke execute on function public.due_sample_groups(uuid, date) from public, anon;
grant execute on function public.due_sample_groups(uuid, date) to authenticated;

create index if not exists sample_specimens_pending_idx
  on public.sample_specimens (company_id, sample_id)
  where status in ('curing', 'ready') and deleted_at is null;

-- Missing company_id indexes found in the audit (O7).
create index if not exists membership_plants_company_idx on public.membership_plants (company_id);
create index if not exists notifications_company_idx on public.notifications (company_id);
create index if not exists sample_events_company_idx on public.sample_events (company_id, sample_id);
create index if not exists test_result_revisions_company_idx on public.test_result_revisions (company_id, test_result_id);
```

---

## 4. Web: veri katmanı ve sunucu eylemleri

### `apps/admin/src/lib/samples.ts`

```ts
import 'server-only';

import { fetchAllPages } from '@betoniq/shared';

import { createSupabaseServerClient } from './supabase/server';

export type FreshMeasurements = {
  slump_mm?: number;
  concrete_temp_c?: number;
  ambient_temp_c?: number;
  air_content_pct?: number;
  fresh_density_kg_m3?: number;
  site_name?: string;
  delivery_note_no?: string;
  concrete_class?: string;
};

export type SampleRow = {
  id: string;
  sample_no: string;
  plant_id: string | null;
  sampled_at: string;
  concrete_class: string | null;
  customer_name: string | null;
  site_name: string | null;
  delivery_note_no: string | null;
  truck_plate: string | null;
  truck_departure_time: string | null;
  truck_arrival_time: string | null;
  consistency_class: string | null;
  structural_element: string | null;
  sampling_location: string | null;
  status: 'registered' | 'curing' | 'in_testing' | 'completed' | 'cancelled';
  field_measurements: FreshMeasurements;
  notes: string | null;
};

export type SpecimenRow = {
  id: string;
  sample_id: string;
  specimen_no: number;
  specimen_type: string;
  planned_test_age_days: number | null;
  curing_method: string | null;
  status: 'curing' | 'ready' | 'tested' | 'discarded' | 'lost';
};

export type ResultRow = {
  id: string;
  invalidation_reason?: string | null;
  sample_specimen_id: string | null;
  calc_value: number | null;
  raw_measurements: Record<string, unknown>;
  calc_details: Record<string, unknown> | null;
  status: 'draft' | 'final' | 'invalidated';
};

export type SessionRow = {
  id: string;
  test_age_days: number | null;
  tested_at: string | null;
  status: 'planned' | 'in_progress' | 'completed' | 'approved' | 'cancelled';
  approved_at: string | null;
  notes: string | null;
  results: ResultRow[];
};

const SAMPLE_COLUMNS =
  'id, sample_no, plant_id, sampled_at, concrete_class, customer_name, site_name, delivery_note_no, truck_plate, truck_departure_time, truck_arrival_time, consistency_class, structural_element, sampling_location, status, field_measurements, notes';

/** Latest samples; `since` (ISO time) keeps only samples taken at or after it. */
export async function listSamples(companyId: string, limit = 100, since?: string): Promise<SampleRow[] | null> {
  const supabase = await createSupabaseServerClient();
  let q = supabase.from('samples').select(SAMPLE_COLUMNS).eq('company_id', companyId).is('deleted_at', null);
  if (since) q = q.gte('sampled_at', since);
  const { data, error } = await q.order('sampled_at', { ascending: false }).limit(limit);
  if (error) return null;
  return (data ?? []) as unknown as SampleRow[];
}

/** Exact number of (not deleted) samples taken at or after `since` (ISO time). */
export async function countSamplesSince(companyId: string, since: string): Promise<number | null> {
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from('samples')
    .select('id', { count: 'exact', head: true })
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .gte('sampled_at', since);
  if (error) return null;
  return count ?? 0;
}

export async function getSample(companyId: string, id: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: sample }, { data: specimens }, { data: sessions }] = await Promise.all([
    supabase.from('samples').select(SAMPLE_COLUMNS).eq('company_id', companyId).eq('id', id).is('deleted_at', null).maybeSingle(),
    supabase
      .from('sample_specimens')
      .select('id, sample_id, specimen_no, specimen_type, planned_test_age_days, curing_method, status')
      .eq('company_id', companyId)
      .eq('sample_id', id)
      .is('deleted_at', null)
      .order('specimen_no'),
    supabase
      .from('test_sessions')
      .select('id, test_age_days, tested_at, status, approved_at, notes, test_results(id, sample_specimen_id, calc_value, raw_measurements, calc_details, status, invalidation_reason)')
      .eq('company_id', companyId)
      .eq('sample_id', id)
      .is('deleted_at', null)
      .order('test_age_days'),
  ]);
  if (!sample) return null;
  return {
    sample: sample as unknown as SampleRow,
    specimens: (specimens ?? []) as unknown as SpecimenRow[],
    sessions: (sessions ?? []).map((s) => ({
      ...(s as unknown as Omit<SessionRow, 'results'>),
      results: ((s as { test_results?: unknown[] }).test_results ?? []).map((r) => ({
        ...(r as ResultRow),
        calc_value: (r as { calc_value: number | string | null }).calc_value === null ? null : Number((r as { calc_value: number | string }).calc_value),
      })),
    })) as SessionRow[],
  };
}

export type DueGroup = {
  sample_id: string;
  sample_no: string;
  sampled_at: string;
  concrete_class: string | null;
  customer_name: string | null;
  site_name: string | null;
  age_days: number;
  due_on: string;
  specimen_count: number;
};

/**
 * Untested specimens grouped per (sample, age), computed in the database so
 * the result is complete however many samples exist. `until` (YYYY-MM-DD)
 * keeps only groups due on or before that day; omit it for everything.
 */
export async function listDueGroups(companyId: string, until?: string): Promise<DueGroup[] | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('due_sample_groups', { p_company_id: companyId, ...(until ? { p_until: until } : {}) });
  if (error) return null;
  return (data ?? []) as unknown as DueGroup[];
}

/** Number of untested specimens (exact count, not limited by page size). */
export async function countPendingSpecimens(companyId: string): Promise<number | null> {
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from('sample_specimens')
    .select('id', { count: 'exact', head: true })
    .eq('company_id', companyId)
    .in('status', ['curing', 'ready'])
    .is('deleted_at', null);
  if (error) return null;
  return count ?? 0;
}

/** Field inspections (standalone fresh concrete checks). */
export async function listFieldInspections(companyId: string, limit = 100) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('field_inspections')
    .select('id, inspected_at, measurements, result, notes, sample_id')
    .eq('company_id', companyId)
    .eq('inspection_type', 'fresh_concrete')
    .is('deleted_at', null)
    .order('inspected_at', { ascending: false })
    .limit(limit);
  if (error) return null;
  return (data ?? []) as unknown as {
    id: string;
    inspected_at: string;
    measurements: FreshMeasurements;
    result: 'pass' | 'fail' | 'observation';
    notes: string | null;
    sample_id: string | null;
  }[];
}

/** "2026-11-30T09:15" in Türkiye time, for datetime-local defaults. */
export function nowLocalInput(): string {
  const d = new Date(Date.now() + 3 * 3600_000);
  return d.toISOString().slice(0, 16);
}

/** Today's date (Türkiye) as YYYY-MM-DD and the request time. */
export function todayTr(): { today: string; now: number } {
  const now = Date.now();
  return { today: new Date(now + 3 * 3600_000).toISOString().slice(0, 10), now };
}

/** Due date (YYYY-MM-DD, Türkiye) for a sampling time + age. */
export function dueOn(sampledAt: string, ageDays: number): string {
  const d = new Date(Date.parse(sampledAt) + 3 * 3600_000);
  d.setUTCDate(d.getUTCDate() + ageDays);
  return d.toISOString().slice(0, 10);
}

export const STATUS_TONE = { registered: 'neutral', curing: 'accent', in_testing: 'warning', completed: 'success', cancelled: 'neutral' } as const;

/** Company rule: maximum plant -> site minutes (null = no warning). */
export async function getMaxTruckMinutes(companyId: string): Promise<number | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from('company_settings').select('max_truck_minutes').eq('company_id', companyId).maybeSingle();
  return (data as { max_truck_minutes?: number | null } | null)?.max_truck_minutes ?? null;
}

/**
 * Samples of the same concrete volume for Çizelge B1.3: same company, concrete
 * class, site and sampling day (Türkiye time). Returns each sample's
 * specimens and results so set results can be evaluated by the caller.
 */
export async function listSameVolume(companyId: string, sample: SampleRow) {
  if (!sample.concrete_class) return [];
  const day = new Date(Date.parse(sample.sampled_at) + 3 * 3600_000).toISOString().slice(0, 10);
  const from = new Date(Date.parse(`${day}T00:00:00+03:00`)).toISOString();
  const to = new Date(Date.parse(`${day}T00:00:00+03:00`) + 86_400_000).toISOString();
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from('samples')
    .select('id, sample_no, sample_specimens(id, specimen_type, planned_test_age_days, status), test_sessions(test_age_days, test_results(sample_specimen_id, calc_value, status))')
    .eq('company_id', companyId)
    .eq('concrete_class', sample.concrete_class)
    .is('deleted_at', null)
    .neq('status', 'cancelled')
    .gte('sampled_at', from)
    .lt('sampled_at', to);
  q = sample.site_name ? q.eq('site_name', sample.site_name) : q.is('site_name', null);
  const { data } = await q;
  return (data ?? []) as unknown as {
    id: string;
    sample_no: string;
    sample_specimens: { id: string; specimen_type: string; planned_test_age_days: number | null; status: string }[];
    test_sessions: { test_age_days: number | null; test_results: { sample_specimen_id: string | null; calc_value: number | string | null; status: string }[] }[];
  }[];
}

/** Samples of the last `days` days with specimens and results (conformity overview). */
export async function listForConformityAll(companyId: string, days = 120) {
  const supabase = await createSupabaseServerClient();
  const from = new Date(Date.now() - days * 86_400_000).toISOString();
  // Pages of 500 (nested rows make big pages heavy); safety cap 10 000 samples.
  const all = await fetchAllPages(
    (a, b) =>
      supabase
        .from('samples')
        .select(
          'id, sample_no, sampled_at, concrete_class, site_name, customer_name, sample_specimens(id, specimen_type, planned_test_age_days, status), test_sessions(test_age_days, test_results(sample_specimen_id, calc_value, status))',
        )
        .eq('company_id', companyId)
        .is('deleted_at', null)
        .neq('status', 'cancelled')
        .gte('sampled_at', from)
        .order('sampled_at', { ascending: false })
        .order('id')
        .range(a, b),
    { pageSize: 500, maxRows: 10_000 },
  );
  if (!all) return null;
  return { rows: all.rows as unknown as import('./conformity').VolumeSample[], truncated: all.truncated };
}

/** Rows only (see listForConformityAll for the "more rows exist" flag). */
export async function listForConformity(companyId: string, days = 120) {
  return (await listForConformityAll(companyId, days))?.rows ?? null;
}
```

### `apps/admin/src/lib/aggregate.ts`

```ts
import 'server-only';

import type { AggregateLimits, SieveResult } from '@betoniq/calculations';

import { createSupabaseServerClient } from './supabase/server';

export type AggregateView = {
  id: string;
  name: string;
  supplier_name: string | null;
  quarry_location: string | null;
  material_type: string;
  size_fraction: string | null;
  plant_id: string | null;
  is_active: boolean;
  limits: AggregateLimits;
  test_interval_days: number | null;
  notes: string | null;
};

export type TestCode = 'AGG_SIEVE' | 'AGG_METHYLENE_BLUE';

export type SieveRaw = { dry_mass_g: number; washed_dry_mass_g: number; pan_mass_g: number; retained: { sizeMm: number; massG: number }[] };
export type MbRaw = { sample_mass_g: number; dye_volume_ml: number };

export type TestView = {
  id: string;
  code: TestCode;
  aggregate_source_id: string;
  aggregate_name: string;
  size_fraction: string | null;
  tested_at: string | null;
  sample_ref: string | null;
  status: 'draft' | 'final' | 'invalidated';
  conformity: 'pending' | 'conforming' | 'nonconforming' | 'no_limits';
  invalidation_reason: string | null;
  notes: string | null;
  raw: SieveRaw | MbRaw;
  calc: (SieveResult & { failures?: unknown[] }) | { mbValue: number; limit?: number | null; failures?: unknown[] } | null;
};

const AGGREGATE_COLUMNS =
  'id, name, supplier_name, quarry_location, material_type, size_fraction, plant_id, is_active, limits, test_interval_days, notes';

export async function listAggregates(companyId: string): Promise<AggregateView[] | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('aggregate_sources')
    .select(AGGREGATE_COLUMNS)
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .order('is_active', { ascending: false })
    .order('name');
  if (error) return null;
  return (data ?? []).map((a) => ({ ...a, limits: (a.limits ?? {}) as AggregateLimits }));
}

export async function getAggregate(companyId: string, id: string): Promise<AggregateView | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('aggregate_sources')
    .select(AGGREGATE_COLUMNS)
    .eq('company_id', companyId)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  return data ? { ...data, limits: (data.limits ?? {}) as AggregateLimits } : null;
}

export async function listTests(
  companyId: string,
  opts: { code?: TestCode; aggregateId?: string; limit?: number } = {},
): Promise<TestView[] | null> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from('aggregate_tests')
    .select(
      'id, aggregate_source_id, tested_at, sample_ref, status, conformity, invalidation_reason, notes, raw_measurements, calc_results, test_methods!inner(code), aggregate_sources!inner(name, size_fraction)',
    )
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .order('tested_at', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(opts.limit ?? 50);
  if (opts.code) query = query.eq('test_methods.code', opts.code);
  if (opts.aggregateId) query = query.eq('aggregate_source_id', opts.aggregateId);
  const { data, error } = await query;
  if (error) return null;
  return (data ?? []).map((r) => {
    const method = r.test_methods as unknown as { code: TestCode };
    const source = r.aggregate_sources as unknown as { name: string; size_fraction: string | null };
    return {
      id: r.id,
      code: method.code,
      aggregate_source_id: r.aggregate_source_id,
      aggregate_name: source.name,
      size_fraction: source.size_fraction,
      tested_at: r.tested_at,
      sample_ref: r.sample_ref,
      status: r.status as TestView['status'],
      conformity: r.conformity as TestView['conformity'],
      invalidation_reason: r.invalidation_reason,
      notes: r.notes,
      raw: r.raw_measurements as unknown as TestView['raw'],
      calc: r.calc_results as unknown as TestView['calc'],
    };
  });
}

/** "0-4" -> "0/4" */
export function fractionLabel(value: string | null | undefined): string | null {
  return value ? value.replace('-', '/') : null;
}

/** Shape passed to client components (plain JSON). */
export function toClientTest(test: TestView) {
  return {
    id: test.id,
    code: test.code,
    aggregate_source_id: test.aggregate_source_id,
    aggregate_name: test.aggregate_name,
    fraction: fractionLabel(test.size_fraction),
    tested_at: test.tested_at,
    sample_ref: test.sample_ref,
    status: test.status,
    conformity: test.conformity,
    invalidation_reason: test.invalidation_reason,
    notes: test.notes,
    raw: test.raw as unknown as Record<string, unknown>,
    calc: test.calc as unknown as Record<string, unknown> | null,
  };
}

export function toAggregateOption(a: AggregateView) {
  const fraction = fractionLabel(a.size_fraction);
  const upper = a.size_fraction ? Number(a.size_fraction.split('-')[1]) : null;
  const lower = a.size_fraction ? Number(a.size_fraction.split('-')[0]) : null;
  return {
    id: a.id,
    label: fraction ? `${a.name} (${fraction})` : a.name,
    upper: upper !== null && Number.isFinite(upper) ? upper : null,
    lower: lower !== null && Number.isFinite(lower) ? lower : null,
    limits: a.limits,
  };
}

export async function listPlantOptions(companyId: string): Promise<{ id: string; name: string }[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from('plants').select('id, name').eq('company_id', companyId).eq('is_active', true).order('name');
  return data ?? [];
}

/** Request time for "overdue" checks (server components render once per request). */
export function requestTime(): number {
  return Date.now();
}

/** "0-4" -> { d: 0, D: 4 } */
export function parseFraction(value: string | null | undefined): { d: number; D: number } | null {
  const m = value ? /^([0-9.]+)-([0-9.]+)$/.exec(value) : null;
  return m ? { d: Number(m[1]), D: Number(m[2]) } : null;
}
```

### `apps/admin/src/lib/conformity.ts`

```ts
import { evaluateGroup, evaluateSet, fckFor, type GroupResult, type SetResult } from '@betoniq/calculations';

type Res = { sample_specimen_id: string | null; calc_value: number | string | null; status: string };

/** Set results per age for one sample; the valid 7-day result feeds the 28-day rule (TS 13515 Ek B1). */
export function setResults(
  specimens: { id: string; planned_test_age_days: number | null }[],
  sessions: { test_age_days: number | null; results?: Res[]; test_results?: Res[] }[],
): Map<number, SetResult> {
  const valueOf = new Map<string, number>();
  for (const s of sessions) {
    for (const r of s.results ?? s.test_results ?? []) {
      if (r.sample_specimen_id && r.status !== 'invalidated' && r.calc_value !== null) valueOf.set(r.sample_specimen_id, Number(r.calc_value));
    }
  }
  const ages = [...new Set(specimens.map((s) => s.planned_test_age_days).filter((a): a is number => a !== null))].sort((a, b) => a - b);
  const out = new Map<number, SetResult>();
  for (const age of ages) {
    const values = specimens.filter((s) => s.planned_test_age_days === age && valueOf.has(s.id)).map((s) => valueOf.get(s.id)!);
    if (!values.length) continue;
    const seven = age === 28 && out.get(7)?.valid ? out.get(7)!.fci : null;
    out.set(age, evaluateSet(values, seven));
  }
  return out;
}

export type VolumeSample = {
  id: string;
  sample_no: string;
  sampled_at: string;
  concrete_class: string | null;
  site_name: string | null;
  customer_name: string | null;
  sample_specimens: { id: string; specimen_type: string; planned_test_age_days: number | null; status: string }[];
  test_sessions: { test_age_days: number | null; test_results: Res[] }[];
};

export type Volume = {
  key: string;
  day: string;
  site: string | null;
  customer: string | null;
  concreteClass: string;
  fck: number | null;
  samples: { id: string; no: string; result28: SetResult | null; waiting: boolean }[];
  group: GroupResult | null;
};

/** Group samples into concrete volumes (same day, site and class) and evaluate Çizelge B1.3. */
export function volumes(samples: VolumeSample[]): Volume[] {
  const map = new Map<string, Volume>();
  for (const s of samples) {
    if (!s.concrete_class) continue;
    const day = new Date(Date.parse(s.sampled_at) + 3 * 3600_000).toISOString().slice(0, 10);
    const key = `${day}|${s.site_name ?? ''}|${s.concrete_class}`;
    const v =
      map.get(key) ??
      ({
        key,
        day,
        site: s.site_name,
        customer: s.customer_name,
        concreteClass: s.concrete_class,
        fck: fckFor(s.concrete_class, s.sample_specimens[0]?.specimen_type ?? 'cube_150'),
        samples: [],
        group: null,
      } satisfies Volume);
    const r28 = setResults(s.sample_specimens, s.test_sessions).get(28) ?? null;
    const has28 = s.sample_specimens.some((x) => x.planned_test_age_days === 28);
    const pending28 = s.sample_specimens.some((x) => x.planned_test_age_days === 28 && (x.status === 'curing' || x.status === 'ready'));
    v.samples.push({ id: s.id, no: s.sample_no, result28: r28, waiting: has28 && pending28 && !r28 });
    map.set(key, v);
  }
  for (const v of map.values()) {
    const valid = v.samples.filter((x) => x.result28?.valid && x.result28.fci !== null).map((x) => x.result28!.fci!);
    v.group = v.fck !== null ? evaluateGroup(valid, v.fck) : null;
  }
  return [...map.values()].sort((a, b) => b.day.localeCompare(a.day));
}
```

### `apps/admin/src/app/actions/samples.ts`

```ts
'use server';

import {
  COMPRESSIVE_STRENGTH,
  CalculationInputError,
  calculateCompressiveStrength,
  roundSlump,
  type SpecimenType,
} from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import { compressiveTestSchema, excludeResultSchema, fieldInspectionSchema, sampleSchema, uuidSchema } from '@betoniq/validation';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireActiveCompany } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage } from '@/lib/functions';
import { formFieldErrors, getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === 'string' ? v : '';
};
const texts = (fd: FormData, key: string) => fd.getAll(key).map((v) => (typeof v === 'string' ? v : ''));

/** Turkish wall-clock "2026-11-30T09:15" -> ISO with the company's offset (Türkiye: +03:00). */
function localToIso(value: string): string {
  return `${value}:00+03:00`;
}

function freshMeasurements(d: {
  slump_mm: number | null;
  concrete_temp_c: number | null;
  ambient_temp_c: number | null;
  air_content_pct: number | null;
  fresh_density: number | null;
}) {
  const m: Record<string, number> = {};
  if (d.slump_mm !== null) m.slump_mm = roundSlump(d.slump_mm);
  if (d.concrete_temp_c !== null) m.concrete_temp_c = d.concrete_temp_c;
  if (d.ambient_temp_c !== null) m.ambient_temp_c = d.ambient_temp_c;
  if (d.air_content_pct !== null) m.air_content_pct = Math.round(d.air_content_pct * 10) / 10;
  if (d.fresh_density !== null) m.fresh_density_kg_m3 = Math.round(d.fresh_density / 10) * 10;
  return m;
}

export async function createSampleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('samples.write')) return { status: 'error', message: t('authErrors.forbidden') };

  const counts = texts(formData, 'plan_count');
  const types = texts(formData, 'plan_type');
  const ages = texts(formData, 'plan_age');
  const curings = texts(formData, 'plan_curing');
  const parsed = sampleSchema.safeParse({
    delivery_id: text(formData, 'delivery_id'),
    sampled_at: text(formData, 'sampled_at'),
    plant_id: text(formData, 'plant_id'),
    concrete_class: text(formData, 'concrete_class'),
    customer_name: text(formData, 'customer_name'),
    site_name: text(formData, 'site_name'),
    delivery_note_no: text(formData, 'delivery_note_no'),
    truck_plate: text(formData, 'truck_plate'),
    truck_departure_time: text(formData, 'truck_departure_time'),
    truck_arrival_time: text(formData, 'truck_arrival_time'),
    consistency_class: text(formData, 'consistency_class'),
    structural_element: text(formData, 'structural_element'),
    sampling_location: text(formData, 'sampling_location'),
    notes: text(formData, 'notes'),
    slump_mm: text(formData, 'slump_mm'),
    concrete_temp_c: text(formData, 'concrete_temp_c'),
    ambient_temp_c: text(formData, 'ambient_temp_c'),
    air_content_pct: text(formData, 'air_content_pct'),
    fresh_density: text(formData, 'fresh_density'),
    specimens: counts.map((count, i) => ({ count, type: types[i], age: ages[i], curing: curings[i] || 'water_tank' })),
  });
  if (!parsed.success) {
    const errors = await formFieldErrors(parsed.error.issues);
    return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: errors };
  }
  const d = parsed.data;
  // A delivery note is always tied to a customer; without one it would silently not be recorded.
  if (d.delivery_note_no && !d.customer_name) {
    return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: { customer_name: t('samples.v.customerForDelivery') } };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('create_sample', {
    p_sample: {
      company_id: company.company_id,
      delivery_id: d.delivery_id,
      // The delivery is recorded from the sample (only sampled deliveries are entered).
      ...(d.delivery_note_no || d.customer_name
        ? {
            delivery: {
              delivery_no: d.delivery_note_no,
              customer_name: d.customer_name,
              site_name: d.site_name,
              recipe_id: uuidSchema.safeParse(formData.get('recipe_id')).success ? String(formData.get('recipe_id')) : null,
              truck_plate: d.truck_plate,
              departure: d.truck_departure_time,
              arrival: d.truck_arrival_time,
              concrete_class: d.concrete_class,
              consistency_class: d.consistency_class,
            },
          }
        : {}),
      plant_id: d.plant_id,
      concrete_class: d.concrete_class,
      structural_element: d.structural_element,
      sampled_at: localToIso(d.sampled_at),
      sampling_location: d.sampling_location,
      customer_name: d.customer_name,
      site_name: d.site_name,
      delivery_note_no: d.delivery_note_no,
      truck_plate: d.truck_plate,
      truck_departure_time: d.truck_departure_time,
      truck_arrival_time: d.truck_arrival_time,
      consistency_class: d.consistency_class,
      notes: d.notes,
      field_measurements: freshMeasurements(d),
    },
    p_specimens: d.specimens,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  redirect(`/dashboard/samples/${data as string}?created=1`);
}

export async function recordCompressiveTestsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { permissions } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('lab.write')) return { status: 'error', message: t('authErrors.forbidden') };

  const ids = texts(formData, 'specimen_id');
  const parsed = compressiveTestSchema.safeParse({
    sample_id: text(formData, 'sample_id'),
    age_days: Number(text(formData, 'age_days')),
    tested_at: text(formData, 'tested_at'),
    notes: text(formData, 'notes'),
    entries: ids
      // Specimens left empty are not tested now.
      .map((id) => ({
        specimen_id: id,
        load_kn: text(formData, `load_${id}`),
        side_a_mm: text(formData, `a_${id}`),
        side_b_mm: text(formData, `b_${id}`),
        height_mm: text(formData, `h_${id}`),
        mass_g: text(formData, `m_${id}`),
        failure_ok: formData.get(`fail_${id}`) !== 'unsatisfactory',
      }))
      .filter((e) => e.load_kn.trim() !== ''),
  });
  if (!parsed.success) {
    const errors = await formFieldErrors(parsed.error.issues);
    return { status: 'error', message: Object.values(errors)[0] ?? t('aggregate.fixErrors'), fieldErrors: errors };
  }
  const d = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { data: specimens, error: spError } = await supabase
    .from('sample_specimens')
    .select('id, specimen_type, specimen_no')
    .eq('sample_id', d.sample_id)
    .in(
      'id',
      d.entries.map((e) => e.specimen_id),
    );
  if (spError || !specimens || specimens.length !== d.entries.length) {
    return { status: 'error', message: t('serverErrors.invalidRequest') };
  }
  const typeOf = new Map(specimens.map((s) => [s.id, s.specimen_type as SpecimenType]));

  let results;
  try {
    results = d.entries.map((e) => {
      const r = calculateCompressiveStrength({
        specimenType: typeOf.get(e.specimen_id)!,
        loadKn: e.load_kn,
        sideAMm: e.side_a_mm,
        sideBMm: e.side_b_mm,
        heightMm: e.height_mm,
        massG: e.mass_g,
      });
      return {
        specimen_id: e.specimen_id,
        raw: {
          max_load_kn: e.load_kn,
          side_a_mm: e.side_a_mm,
          side_b_mm: e.side_b_mm,
          height_mm: e.height_mm,
          mass_g: e.mass_g,
          failure_type: e.failure_ok ? 'satisfactory' : 'unsatisfactory',
        },
        value: r.strengthMpa,
        details: r,
      };
    });
  } catch (error) {
    if (error instanceof CalculationInputError) return { status: 'error', message: t(`samples.calc.${error.code}` as MessageKey) };
    throw error;
  }

  const { error } = await supabase.rpc('record_compressive_tests', {
    p_sample_id: d.sample_id,
    p_age_days: d.age_days,
    p_tested_at: localToIso(d.tested_at),
    p_method: COMPRESSIVE_STRENGTH.method,
    p_version: COMPRESSIVE_STRENGTH.version,
    p_results: results,
    p_notes: d.notes ?? undefined,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  redirect(`/dashboard/samples/${d.sample_id}?tested=${d.age_days}`);
}

export async function approveSessionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions, user } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('lab.approve')) return { status: 'error', message: t('authErrors.forbidden') };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: t('serverErrors.invalidRequest') };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('test_sessions')
    .update({ status: 'approved', approved_by: user.id, approved_at: new Date().toISOString() })
    .eq('id', id.data)
    .eq('company_id', company.company_id)
    .eq('status', 'completed')
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: t('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: t('samples.approved') };
}

export async function createFieldInspectionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions, user } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('field.write')) return { status: 'error', message: t('authErrors.forbidden') };
  const parsed = fieldInspectionSchema.safeParse({
    inspected_at: text(formData, 'inspected_at'),
    plant_id: text(formData, 'plant_id'),
    site_name: text(formData, 'site_name'),
    delivery_note_no: text(formData, 'delivery_note_no'),
    consistency_class: text(formData, 'consistency_class'),
    concrete_class: text(formData, 'concrete_class'),
    slump_mm: text(formData, 'slump_mm'),
    concrete_temp_c: text(formData, 'concrete_temp_c'),
    ambient_temp_c: text(formData, 'ambient_temp_c'),
    air_content_pct: text(formData, 'air_content_pct'),
    fresh_density: text(formData, 'fresh_density'),
    result: text(formData, 'result') || 'observation',
    notes: text(formData, 'notes'),
  });
  if (!parsed.success) {
    return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: await formFieldErrors(parsed.error.issues) };
  }
  const d = parsed.data;
  const measurements = {
    ...freshMeasurements(d),
    ...(d.site_name ? { site_name: d.site_name } : {}),
    ...(d.delivery_note_no ? { delivery_note_no: d.delivery_note_no } : {}),
    ...(d.concrete_class ? { concrete_class: d.concrete_class } : {}),
    ...(d.consistency_class ? { consistency_class: d.consistency_class } : {}),
  };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('field_inspections').insert({
    company_id: company.company_id,
    plant_id: d.plant_id,
    inspection_type: 'fresh_concrete',
    inspected_at: localToIso(d.inspected_at),
    inspector_id: user.id,
    measurements,
    result: d.result,
    notes: d.notes,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: t('samples.fieldSaved') };
}

/** Leave one specimen out of the set result, with the reason (TS 13515 Ek B1, B1.2 (6)). */
export async function excludeResultAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('lab.write')) return { status: 'error', message: t('authErrors.forbidden') };
  const parsed = excludeResultSchema.safeParse({ id: formData.get('id'), reason: text(formData, 'reason') });
  if (!parsed.success) {
    const errors = await formFieldErrors(parsed.error.issues);
    return { status: 'error', message: Object.values(errors)[0], fieldErrors: errors };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('test_results')
    .update({ status: 'invalidated', invalidation_reason: parsed.data.reason, change_reason: parsed.data.reason })
    .eq('id', parsed.data.id)
    .eq('company_id', company.company_id)
    .neq('status', 'invalidated')
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: t('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: t('samples.excluded') };
}
```

### `apps/admin/src/app/actions/aggregate.ts`

```ts
'use server';

import {
  CalculationInputError,
  METHYLENE_BLUE,
  SIEVE_ANALYSIS,
  calculateMethyleneBlue,
  calculateSieveAnalysis,
  combineConformity,
  evaluateMethyleneBlue,
  evaluateSieve,
  evaluateSieveStandard,
  finesCategoriesFor,
  gradingCategoriesFor,
  type AggregateLimits,
} from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import {
  aggregateSchema,
  invalidateTestSchema,
  limitsSchema,
  methyleneBlueTestSchema,
  parseSizeFraction,
  sieveTestSchema,
  uuidSchema,
} from '@betoniq/validation';
import { refresh } from 'next/cache';

import { requireActiveCompany } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage } from '@/lib/functions';
import { formFieldErrors, getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

function texts(formData: FormData, key: string): string[] {
  return formData.getAll(key).map((v) => (typeof v === 'string' ? v : ''));
}

async function requireAggregateWriter() {
  const ctx = await requireActiveCompany();
  if (!ctx.permissions.has('aggregate.write')) return { ctx, denied: (await getT())('authErrors.forbidden') };
  return { ctx, denied: null };
}

async function calcError(error: unknown): Promise<FormState> {
  const t = await getT();
  if (error instanceof CalculationInputError) {
    return { status: 'error', message: t(`aggregate.calc.${error.code}` as MessageKey) };
  }
  throw error;
}

// ---------------------------------------------------------------------------
// Aggregate cards
// ---------------------------------------------------------------------------
function parseAggregate(formData: FormData) {
  return aggregateSchema.safeParse({
    name: text(formData, 'name'),
    supplier_name: text(formData, 'supplier_name'),
    quarry_location: text(formData, 'quarry_location'),
    material_type: text(formData, 'material_type'),
    size_lower: text(formData, 'size_lower'),
    size_upper: text(formData, 'size_upper'),
    plant_id: text(formData, 'plant_id'),
    test_interval_days: text(formData, 'test_interval_days'),
    notes: text(formData, 'notes'),
  });
}

export async function createAggregateAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const parsed = parseAggregate(formData);
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('aggregate_sources').insert({ ...parsed.data, company_id: ctx.company.company_id });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: (await getT())('aggregate.added', { name: parsed.data.name }) };
}

export async function updateAggregateAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };
  const parsed = parseAggregate(formData);
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('aggregate_sources')
    .update(parsed.data)
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: (await getT())('aggregate.updated') };
}

export async function setAggregateActiveAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };
  const active = formData.get('active') === 'true';
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('aggregate_sources')
    .update({ is_active: active })
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id);
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: (await getT())(active ? 'aggregate.reactivated' : 'aggregate.archivedDone') };
}

export async function saveLimitsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };

  const sizes = texts(formData, 'limit_size');
  const mins = texts(formData, 'limit_min');
  const maxs = texts(formData, 'limit_max');
  const parsed = limitsSchema.safeParse({
    standardGrading: text(formData, 'standard_grading'),
    standardFines: text(formData, 'standard_fines'),
    sieve: sizes.map((size, i) => ({ sizeMm: Number(size), minPassingPct: mins[i] ?? '', maxPassingPct: maxs[i] ?? '' })),
    maxFinesPct: text(formData, 'max_fines'),
    maxMbValue: text(formData, 'max_mb'),
  });
  if (!parsed.success) {
    const errors = await formFieldErrors(parsed.error.issues);
    return { status: 'error', message: Object.values(errors)[0], fieldErrors: errors };
  }

  // The chosen standard categories must fit the aggregate's d/D fraction.
  const supabaseRead = await createSupabaseServerClient();
  const { data: card } = await supabaseRead
    .from('aggregate_sources')
    .select('size_fraction')
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id)
    .maybeSingle();
  const fraction = parseSizeFraction(card?.size_fraction);
  const t = await getT();
  if (parsed.data.standardGrading && (!fraction || !gradingCategoriesFor(fraction.lower, fraction.upper).includes(parsed.data.standardGrading))) {
    return { status: 'error', message: t('aggregate.v.standardNotForFraction') };
  }
  if (parsed.data.standardFines && (!fraction || !finesCategoriesFor(fraction.lower).includes(parsed.data.standardFines))) {
    return { status: 'error', message: t('aggregate.v.standardNotForFraction') };
  }

  const limits: AggregateLimits = {
    standardGrading: parsed.data.standardGrading,
    standardFines: parsed.data.standardFines,
    sieve: parsed.data.sieve.filter((r) => r.minPassingPct !== null || r.maxPassingPct !== null),
    maxFinesPct: parsed.data.maxFinesPct,
    maxMbValue: parsed.data.maxMbValue,
  };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('aggregate_sources')
    .update({ limits })
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: (await getT())('aggregate.limitsSaved') };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
async function loadAggregate(companyId: string, aggregateId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('aggregate_sources')
    .select('id, plant_id, limits, size_fraction')
    .eq('id', aggregateId)
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .maybeSingle();
  return data ? { ...data, limits: (data.limits ?? {}) as AggregateLimits, fraction: parseSizeFraction(data.size_fraction) } : null;
}

async function methodId(code: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from('test_methods').select('id').is('company_id', null).eq('code', code).maybeSingle();
  return data?.id ?? null;
}

export async function saveSieveTestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };

  const sizes = texts(formData, 'sieve_size');
  const masses = texts(formData, 'sieve_mass');
  const parsed = sieveTestSchema.safeParse({
    aggregate_id: text(formData, 'aggregate_id'),
    tested_on: text(formData, 'tested_on'),
    sample_ref: text(formData, 'sample_ref'),
    notes: text(formData, 'notes'),
    final: formData.get('final') === 'true',
    dry_mass_g: text(formData, 'dry_mass_g'),
    washed_dry_mass_g: text(formData, 'washed_dry_mass_g'),
    pan_mass_g: text(formData, 'pan_mass_g') || '0',
    // An empty cell means nothing was retained on that sieve.
    retained: sizes.map((size, i) => ({ sizeMm: Number(size), massG: masses[i]?.trim() ? masses[i] : '0' })),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };
  const input = parsed.data;

  const aggregate = await loadAggregate(ctx.company.company_id, input.aggregate_id);
  if (!aggregate) return { status: 'error', fieldErrors: { aggregate_id: (await getT())('aggregate.v.selectAggregate') } };

  let result;
  try {
    result = calculateSieveAnalysis({
      dryMassG: input.dry_mass_g,
      washedDryMassG: input.washed_dry_mass_g,
      panMassG: input.pan_mass_g,
      retained: input.retained,
    });
  } catch (error) {
    return calcError(error);
  }
  const own = evaluateSieve(result, aggregate.limits);
  const standard = evaluateSieveStandard(result, aggregate.limits, aggregate.fraction?.lower ?? null, aggregate.fraction?.upper ?? null);
  const conformity = { conformity: combineConformity(standard, own) };

  const method = await methodId('AGG_SIEVE');
  if (!method) return { status: 'error', message: (await getT())('serverErrors.unavailable') };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('aggregate_tests').insert({
    company_id: ctx.company.company_id,
    plant_id: aggregate.plant_id,
    aggregate_source_id: aggregate.id,
    test_method_id: method,
    sample_ref: input.sample_ref ?? null,
    tested_at: `${input.tested_on}T12:00:00Z`,
    tested_by: ctx.user.id,
    raw_measurements: {
      dry_mass_g: input.dry_mass_g,
      washed_dry_mass_g: input.washed_dry_mass_g,
      pan_mass_g: input.pan_mass_g,
      retained: input.retained,
    },
    // Both checks are frozen with the result, together with the limits used.
    calc_results: { ...result, limits: aggregate.limits, fraction: aggregate.fraction, own, standard },
    calculation_method: SIEVE_ANALYSIS.method,
    calculation_version: SIEVE_ANALYSIS.version,
    calculated_at: new Date().toISOString(),
    conformity: conformity.conformity,
    status: input.final ? 'final' : 'draft',
    notes: input.notes ?? null,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  const t = await getT();
  return { status: 'success', message: t(input.final ? 'aggregate.testSavedFinal' : 'aggregate.testSavedDraft') };
}

export async function saveMethyleneBlueTestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };

  const parsed = methyleneBlueTestSchema.safeParse({
    aggregate_id: text(formData, 'aggregate_id'),
    tested_on: text(formData, 'tested_on'),
    sample_ref: text(formData, 'sample_ref'),
    notes: text(formData, 'notes'),
    final: formData.get('final') === 'true',
    sample_mass_g: text(formData, 'sample_mass_g'),
    dye_volume_ml: text(formData, 'dye_volume_ml'),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };
  const input = parsed.data;

  const aggregate = await loadAggregate(ctx.company.company_id, input.aggregate_id);
  if (!aggregate) return { status: 'error', fieldErrors: { aggregate_id: (await getT())('aggregate.v.selectAggregate') } };

  let result;
  try {
    result = calculateMethyleneBlue({ sampleMassG: input.sample_mass_g, dyeVolumeMl: input.dye_volume_ml });
  } catch (error) {
    return calcError(error);
  }
  const conformity = evaluateMethyleneBlue(result.mbValue, aggregate.limits);

  const method = await methodId('AGG_METHYLENE_BLUE');
  if (!method) return { status: 'error', message: (await getT())('serverErrors.unavailable') };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('aggregate_tests').insert({
    company_id: ctx.company.company_id,
    plant_id: aggregate.plant_id,
    aggregate_source_id: aggregate.id,
    test_method_id: method,
    sample_ref: input.sample_ref ?? null,
    tested_at: `${input.tested_on}T12:00:00Z`,
    tested_by: ctx.user.id,
    raw_measurements: { sample_mass_g: input.sample_mass_g, dye_volume_ml: input.dye_volume_ml },
    calc_results: { ...result, limit: aggregate.limits.maxMbValue ?? null, failures: conformity.failures },
    calculation_method: METHYLENE_BLUE.method,
    calculation_version: METHYLENE_BLUE.version,
    calculated_at: new Date().toISOString(),
    conformity: conformity.conformity,
    status: input.final ? 'final' : 'draft',
    notes: input.notes ?? null,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  const t = await getT();
  return { status: 'success', message: t(input.final ? 'aggregate.testSavedFinal' : 'aggregate.testSavedDraft') };
}

export async function finalizeTestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('aggregate_tests')
    .update({ status: 'final' })
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id)
    .eq('status', 'draft')
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: (await getT())('aggregate.finalized') };
}

export async function invalidateTestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const parsed = invalidateTestSchema.safeParse({ id: formData.get('id'), reason: text(formData, 'reason') });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('aggregate_tests')
    .update({ status: 'invalidated', invalidation_reason: parsed.data.reason })
    .eq('id', parsed.data.id)
    .eq('company_id', ctx.company.company_id)
    .neq('status', 'invalidated')
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: (await getT())('aggregate.invalidated') };
}
```

---

## 5. Web: Numune sayfaları

### `apps/admin/src/app/(dashboard)/dashboard/samples/page.tsx`

```tsx
import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { EmptyState, SpecimensArt } from '@/components/illustrations';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { STATUS_TONE, countPendingSpecimens, countSamplesSince, listDueGroups, listSamples, todayTr } from '@/lib/samples';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.title') };
}


async function SamplesContent() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const { today } = todayTr();
  // Month start in Türkiye time (UTC+3) as an exact instant.
  const monthStart = new Date(Date.parse(`${today.slice(0, 7)}-01T00:00:00+03:00`)).toISOString();
  const [samples, curing, due, thisMonth] = await Promise.all([
    listSamples(company.company_id, 200),
    countPendingSpecimens(company.company_id),
    listDueGroups(company.company_id, today),
    countSamplesSince(company.company_id, monthStart),
  ]);
  if (!samples || curing === null || !due || thisMonth === null) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const dueToday = due.reduce((n, g) => n + g.specimen_count, 0);
  const canWrite = permissions.has('samples.write');

  return (
    <>
      <PageBand
        image="/img/kupler.jpg"
        imagePosition="object-[70%_60%]"
        title={t('samples.title')}
        description={t('samples.intro')}
        stats={[
          { label: t('samples.statMonth'), value: thisMonth },
          { label: t('samples.statCuring'), value: curing },
          { label: t('samples.statDue'), value: dueToday },
        ]}
        actions={
          canWrite ? (
            <Link href="/dashboard/samples/new" className="press inline-flex h-10 items-center gap-2 rounded-lg bg-accent-500 px-4 text-sm font-semibold text-graphite-950 hover:bg-accent-400">
              <Icons.plus width={18} height={18} /> {t('samples.newTitle')}
            </Link>
          ) : undefined
        }
      />
      <Card>
        <CardHeader title={t('samples.listTitle')} />
        {samples.length === 0 ? (
          <EmptyState art={<SpecimensArt />} title={t('samples.emptyTitle')} text={canWrite ? t('samples.emptyWriter') : t('samples.emptyReader')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-concrete-500">
                <tr className="border-b border-concrete-200">
                  <th className="py-2 pr-3 font-medium">{t('samples.f.sampleNo')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.sampledAt')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.concreteClass')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.site')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.truck')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.slump')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-100">
                {samples.map((s) => (
                  <tr key={s.id} className="hover:bg-concrete-50">
                    <td className="py-2.5 pr-3">
                      <Link href={`/dashboard/samples/${s.id}`} className="font-display font-bold text-accent-700 hover:text-accent-600">
                        {s.sample_no}
                      </Link>
                    </td>
                    <td className="tabular py-2.5 pr-3 text-graphite-700">{formatDate(locale, s.sampled_at, 'short')}</td>
                    <td className="py-2.5 pr-3 font-semibold text-graphite-900">{s.concrete_class ?? '—'}</td>
                    <td className="py-2.5 pr-3 text-graphite-700">
                      {[s.customer_name, s.site_name].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="tabular py-2.5 pr-3 text-graphite-700">
                      {s.truck_plate ?? '—'}
                      {s.truck_departure_time || s.truck_arrival_time ? (
                        <span className="block text-[11px] text-concrete-500">
                          {s.truck_departure_time?.slice(0, 5) ?? '—'} → {s.truck_arrival_time?.slice(0, 5) ?? '—'}
                        </span>
                      ) : null}
                    </td>
                    <td className="tabular py-2.5 pr-3 text-graphite-700">
                      {s.field_measurements.slump_mm != null ? `${s.field_measurements.slump_mm} mm` : '—'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={STATUS_TONE[s.status]}>{t(`samples.status.${s.status}` as MessageKey)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

export default function SamplesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <SamplesContent />
    </Suspense>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/samples/new/page.tsx`

```tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { Alert, PageHeader, Skeleton } from '@/components/ui';
import { listPlantOptions } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { listCustomers, listRecipes } from '@/lib/production';
import { nowLocalInput } from '@/lib/samples';

import { SampleForm } from './sample-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.newTitle') };
}

async function NewSampleContent() {
  const [{ company, permissions }, t] = await Promise.all([requireActiveCompany(), getT()]);
  if (!permissions.has('samples.write')) return <Alert tone="info">{t('samples.writerRequired')}</Alert>;
  const [plants, customers, recipes] = await Promise.all([
    listPlantOptions(company.company_id),
    listCustomers(company.company_id),
    listRecipes(company.company_id),
  ]);
  return (
    <>
      <Link href="/dashboard/samples" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-concrete-500 hover:text-graphite-900">
        <Icons.arrowRight width={16} height={16} className="rotate-180" /> {t('samples.title')}
      </Link>
      <PageHeader title={t('samples.newTitle')} description={t('samples.newIntro')} />
      <SampleForm
        plants={plants}
        now={nowLocalInput()}
        defaultPlant={plants[0]?.id ?? ''}
        customers={(customers ?? []).map((c) => ({ name: c.name, sites: c.projects.map((p) => p.name) }))}
        recipes={(recipes ?? []).filter((r) => r.is_active).map((r) => ({ id: r.id, code: r.code, concrete_class: r.concrete_class, consistency_class: r.consistency_class }))}
      />
    </>
  );
}

export default function NewSamplePage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <NewSampleContent />
    </Suspense>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/samples/new/sample-form.tsx`

```tsx
'use client';

import type { MessageKey } from '@betoniq/shared';
import { useActionState, useState } from 'react';

import { createSampleAction } from '@/app/actions/samples';
import { useMessage, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Card, CardHeader, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../../aggregate/aggregate-forms';

export const CONCRETE_CLASS_OPTIONS = [
  'C8/10', 'C12/15', 'C16/20', 'C20/25', 'C25/30', 'C30/37', 'C35/45', 'C40/50', 'C45/55', 'C50/60', 'C55/67', 'C60/75',
];
export const CONSISTENCY_OPTIONS = [
  { value: 'S1', label: 'S1 (10–40 mm)' },
  { value: 'S2', label: 'S2 (50–90 mm)' },
  { value: 'S3', label: 'S3 (100–150 mm)' },
  { value: 'S4', label: 'S4 (160–210 mm)' },
  { value: 'S5', label: 'S5 (≥ 220 mm)' },
];
export const SPECIMEN_TYPES = ['cube_150', 'cube_100', 'cylinder_150x300', 'cylinder_100x200'] as const;
const CURING = ['water_tank', 'moist_room', 'field', 'other'] as const;

type PlanRow = { key: number; count: string; type: string; age: string; curing: string };

export function FreshFields({ errors }: { errors: Record<string, string> }) {
  const t = useT();
  const m = useMessage();
  const f = (name: string, label: MessageKey, unit: string) => (
    <Field label={`${t(label)} (${unit})`} name={name} error={m(errors[name])}>
      <Input autoComplete="off" name={name} inputMode="decimal" invalid={Boolean(errors[name])} />
    </Field>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {f('slump_mm', 'samples.f.slump', 'mm')}
      {f('concrete_temp_c', 'samples.f.concreteTemp', '°C')}
      {f('ambient_temp_c', 'samples.f.ambientTemp', '°C')}
      {f('air_content_pct', 'samples.f.air', '%')}
      {f('fresh_density', 'samples.f.freshDensity', 'kg/m³')}
    </div>
  );
}

export function SampleForm({
  plants,
  now,
  defaultPlant,
  customers,
  recipes,
}: {
  plants: { id: string; name: string }[];
  now: string;
  defaultPlant: string;
  customers: { name: string; sites: string[] }[];
  recipes: { id: string; code: string; concrete_class: string; consistency_class: string | null }[];
}) {
  const [state, formAction, pending] = useActionState(createSampleAction, initialFormState);
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  const [customer, setCustomer] = useState('');
  const [recipeId, setRecipeId] = useState('');
  const [cls, setCls] = useState('C30/37');
  const [consistency, setConsistency] = useState('S4');
  const norm = (s: string) => s.trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
  const sites = customers.find((c) => norm(c.name) === norm(customer))?.sites ?? [];
  const [plan, setPlan] = useState<PlanRow[]>([
    { key: 1, count: '3', type: 'cube_150', age: '7', curing: 'water_tank' },
    { key: 2, count: '3', type: 'cube_150', age: '28', curing: 'water_tank' },
  ]);
  const update = (key: number, patch: Partial<PlanRow>) => setPlan((p) => p.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const total = plan.reduce((s, r) => s + (Number(r.count) || 0), 0);

  function chooseRecipe(id: string) {
    setRecipeId(id);
    const r = recipes.find((x) => x.id === id);
    if (r) {
      setCls(r.concrete_class);
      if (r.consistency_class) setConsistency(r.consistency_class);
    }
  }

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-6" noValidate autoComplete="off">
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}

      <Card>
        <CardHeader title={t('samples.deliveryTitle')} description={t('samples.deliveryIntro')} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('samples.f.deliveryNote')} name="delivery_note_no" error={m(e.delivery_note_no)}>
            <Input autoComplete="off" name="delivery_note_no" invalid={Boolean(e.delivery_note_no)} />
          </Field>
          <Field label={t('samples.f.truckPlate')} name="truck_plate" error={m(e.truck_plate)}>
            <Input autoComplete="off" name="truck_plate" className="uppercase" placeholder="33 ABC 123" invalid={Boolean(e.truck_plate)} />
          </Field>
          <Field label={t('samples.f.truckTime')} name="truck_departure_time" error={m(e.truck_departure_time)} hint={t('samples.truckTimeHint')}>
            <Input autoComplete="off" name="truck_departure_time" type="time" invalid={Boolean(e.truck_departure_time)} />
          </Field>
          <Field label={t('samples.f.truckArrival')} name="truck_arrival_time" error={m(e.truck_arrival_time)}>
            <Input autoComplete="off" name="truck_arrival_time" type="time" invalid={Boolean(e.truck_arrival_time)} />
          </Field>
          <Field label={t('samples.f.customer')} name="customer_name" error={m(e.customer_name)} hint={t('samples.customerHint')}>
            <Input autoComplete="off" name="customer_name" list="customer-list" value={customer} onChange={(ev) => setCustomer(ev.target.value)} invalid={Boolean(e.customer_name)} />
          </Field>
          <datalist id="customer-list">
            {customers.map((c) => (
              <option key={c.name} value={c.name} />
            ))}
          </datalist>
          <Field label={t('samples.f.site')} name="site_name" error={m(e.site_name)}>
            <Input autoComplete="off" name="site_name" list="site-list" invalid={Boolean(e.site_name)} />
          </Field>
          <datalist id="site-list">
            {sites.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <Field label={t('production.f.recipe')} name="recipe_id">
            <select id="recipe_id" name="recipe_id" value={recipeId} onChange={(ev) => chooseRecipe(ev.target.value)} className={selectClass}>
              <option value="">—</option>
              {recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.concrete_class} {r.consistency_class ?? ''}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title={t('samples.sectionSample')} description={t('samples.sectionSampleIntro')} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t('samples.f.sampledAt')} name="sampled_at" error={m(e.sampled_at)}>
            <Input autoComplete="off" name="sampled_at" type="datetime-local" defaultValue={now} invalid={Boolean(e.sampled_at)} />
          </Field>
          <Field label={t('aggregate.f.plant')} name="plant_id" error={m(e.plant_id)}>
            <select id="plant_id" name="plant_id" defaultValue={defaultPlant} className={selectClass}>
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('samples.f.concreteClass')} name="concrete_class" error={m(e.concrete_class)}>
            <select id="concrete_class" name="concrete_class" value={cls} onChange={(ev) => setCls(ev.target.value)} className={selectClass}>
              <option value="">—</option>
              {CONCRETE_CLASS_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('samples.f.consistency')} name="consistency_class" error={m(e.consistency_class)} hint={t('samples.consistencyHint')}>
            <select id="consistency_class" name="consistency_class" value={consistency} onChange={(ev) => setConsistency(ev.target.value)} className={selectClass}>
              <option value="">—</option>
              {CONSISTENCY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('samples.f.element')} name="structural_element" error={m(e.structural_element)} hint={t('samples.elementHint')}>
            <Input autoComplete="off" name="structural_element" invalid={Boolean(e.structural_element)} />
          </Field>
          <Field label={t('samples.f.location')} name="sampling_location" error={m(e.sampling_location)} hint={t('samples.locationHint')}>
            <Input autoComplete="off" name="sampling_location" invalid={Boolean(e.sampling_location)} />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title={t('samples.sectionFresh')} description={t('samples.sectionFreshIntro')} />
        <FreshFields errors={e} />
      </Card>

      <Card>
        <CardHeader title={t('samples.sectionPlan')} description={t('samples.sectionPlanIntro', { count: total })} />
        <div className="space-y-3">
          {plan.map((r) => (
            <div key={r.key} className="grid grid-cols-2 gap-3 rounded-xl border border-concrete-200 p-3 sm:grid-cols-[90px_1fr_120px_1fr_auto] sm:items-end">
              <Field label={t('samples.f.count')} name={`plan_count_${r.key}`}>
                <Input autoComplete="off" id={`plan_count_${r.key}`} name="plan_count" inputMode="numeric" value={r.count} onChange={(ev) => update(r.key, { count: ev.target.value })} />
              </Field>
              <Field label={t('samples.f.specimenType')} name={`plan_type_${r.key}`}>
                <select id={`plan_type_${r.key}`} name="plan_type" value={r.type} onChange={(ev) => update(r.key, { type: ev.target.value })} className={selectClass}>
                  {SPECIMEN_TYPES.map((s) => (
                    <option key={s} value={s}>
                      {t(`samples.types.${s}` as MessageKey)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('samples.f.age')} name={`plan_age_${r.key}`}>
                <Input autoComplete="off" id={`plan_age_${r.key}`} name="plan_age" inputMode="numeric" value={r.age} onChange={(ev) => update(r.key, { age: ev.target.value })} />
              </Field>
              <Field label={t('samples.f.curing')} name={`plan_curing_${r.key}`}>
                <select id={`plan_curing_${r.key}`} name="plan_curing" value={r.curing} onChange={(ev) => update(r.key, { curing: ev.target.value })} className={selectClass}>
                  {CURING.map((c) => (
                    <option key={c} value={c}>
                      {t(`samples.curing.${c}` as MessageKey)}
                    </option>
                  ))}
                </select>
              </Field>
              <button
                type="button"
                aria-label={t('samples.removeRow')}
                disabled={plan.length === 1}
                onClick={() => setPlan((p) => p.filter((x) => x.key !== r.key))}
                className="h-10 rounded-md px-2 text-concrete-400 hover:bg-concrete-100 hover:text-graphite-700 disabled:opacity-30"
              >
                <Icons.close width={16} height={16} />
              </button>
            </div>
          ))}
          {e.specimens ? <p className="text-xs font-medium text-red-600">{m(e.specimens)}</p> : null}
          <button
            type="button"
            onClick={() => setPlan((p) => [...p, { key: Date.now(), count: '3', type: p.at(-1)?.type ?? 'cube_150', age: '3', curing: 'water_tank' }])}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-700 hover:text-accent-600"
          >
            <Icons.plus width={16} height={16} /> {t('samples.addRow')}
          </button>
        </div>
      </Card>

      <Card>
        <Field label={t('aggregate.f.notes')} name="notes" error={m(e.notes)}>
          <Textarea name="notes" rows={2} invalid={Boolean(e.notes)} />
        </Field>
      </Card>

      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {t('samples.save')}
      </SubmitButton>
    </form>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/samples/[id]/page.tsx`

```tsx
import { checkSlump, evaluateGroup, fckFor, travelMinutes, type SetResult } from '@betoniq/calculations';
import { formatDate, type MessageKey } from '@betoniq/shared';
import { uuidSchema } from '@betoniq/validation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { Icons } from '@/components/icons';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton, cx } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { setResults } from '@/lib/conformity';
import { getLocale, getT } from '@/lib/i18n';
import { STATUS_TONE, dueOn, getMaxTruckMinutes, getSample, listSameVolume, todayTr } from '@/lib/samples';

import { ApproveButton } from './approve-button';
import { ExcludeButton } from './exclude-button';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.detailTitle') };
}

async function SampleDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; tested?: string }> }) {
  const [{ id }, sp, { company, permissions }, t, locale] = await Promise.all([params, searchParams, requireActiveCompany(), getT(), getLocale()]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const data = await getSample(company.company_id, id);
  if (!data) notFound();
  const { sample, specimens, sessions } = data;
  const [maxTruck, sameVolume] = await Promise.all([getMaxTruckMinutes(company.company_id), listSameVolume(company.company_id, sample)]);
  const { today } = todayTr();
  const fm = sample.field_measurements;
  const ages = [...new Set(specimens.map((s) => s.planned_test_age_days).filter((a): a is number => a !== null))].sort((a, b) => a - b);
  const resultBySpecimen = new Map(sessions.flatMap((s) => s.results.map((r) => [r.sample_specimen_id, { r, s }] as const)));
  const canTest = permissions.has('lab.write');
  const canApprove = permissions.has('lab.approve');

  const slump = checkSlump(fm.slump_mm, sample.consistency_class);
  const travel = travelMinutes(sample.truck_departure_time, sample.truck_arrival_time);
  const travelLate = travel !== null && maxTruck !== null && travel > maxTruck;
  const sets = setResults(specimens, sessions);
  const fck = fckFor(sample.concrete_class, specimens[0]?.specimen_type ?? 'cube_150');
  const groupRows = sameVolume.map((s) => ({ id: s.id, no: s.sample_no, result: setResults(s.sample_specimens, s.test_sessions).get(28) ?? null }));
  const validGroup = groupRows.filter((g) => g.result?.valid && g.result.fci !== null).map((g) => g.result!.fci!);
  const group = fck !== null ? evaluateGroup(validGroup, fck) : null;

  const fresh: { label: MessageKey; value: number | undefined; unit: string; digits: number }[] = [
    { label: 'samples.f.slump', value: fm.slump_mm, unit: 'mm', digits: 0 },
    { label: 'samples.f.concreteTemp', value: fm.concrete_temp_c, unit: '°C', digits: 1 },
    { label: 'samples.f.ambientTemp', value: fm.ambient_temp_c, unit: '°C', digits: 1 },
    { label: 'samples.f.air', value: fm.air_content_pct, unit: '%', digits: 1 },
    { label: 'samples.f.freshDensity', value: fm.fresh_density_kg_m3, unit: 'kg/m³', digits: 0 },
  ];
  const reasonKey: Record<SetResult['reason'], MessageKey> = {
    ok: 'samples.setOk',
    too_few: 'samples.setTooFew',
    range: 'samples.setRange',
    below_7_day: 'samples.setBelow7',
  };
  const result28 = sets.get(28)?.fci;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard/samples" className="inline-flex items-center gap-1 text-sm font-semibold text-concrete-500 hover:text-graphite-900">
          <Icons.arrowRight width={16} height={16} className="rotate-180" /> {t('samples.title')}
        </Link>
        <span className="flex flex-wrap gap-2">
          {permissions.has('ebis.write') ? (
            <Link
              href={`/dashboard/ebis?sample=${sample.id}`}
              className="press inline-flex h-9 items-center gap-2 rounded-lg border border-concrete-300 bg-white px-3 text-sm font-semibold text-graphite-900 hover:bg-concrete-100"
            >
              <Icons.ebis width={16} height={16} /> {t('samples.ebisRecord')}
            </Link>
          ) : null}
          {permissions.has('quality.write') ? (
            <Link
              href={`/dashboard/quality?sample=${sample.id}&title=${encodeURIComponent(t('samples.ncTitleFor', { no: sample.sample_no }))}`}
              className="press inline-flex h-9 items-center gap-2 rounded-lg border border-concrete-300 bg-white px-3 text-sm font-semibold text-graphite-900 hover:bg-concrete-100"
            >
              <Icons.quality width={16} height={16} /> {t('samples.openNc')}
            </Link>
          ) : null}
        <Link
          href={`/dashboard/samples/${sample.id}/report`}
          className="press inline-flex h-9 items-center gap-2 rounded-lg border border-concrete-300 bg-white px-3 text-sm font-semibold text-graphite-900 hover:bg-concrete-100"
        >
          <Icons.report width={16} height={16} /> {t('samples.report')}
        </Link>
        </span>
      </div>
      {sp.created ? (
        <div className="mb-4">
          <Alert tone="success">{t('samples.created', { no: sample.sample_no })}</Alert>
        </div>
      ) : null}
      {sp.tested ? (
        <div className="mb-4">
          <Alert tone="success">{t('samples.testedSaved', { age: sp.tested })}</Alert>
        </div>
      ) : null}
      {slump === 'low' || slump === 'high' ? (
        <div className="mb-4">
          <Alert tone="error">{t(slump === 'low' ? 'samples.slumpLow' : 'samples.slumpHigh', { slump: fm.slump_mm ?? 0, cls: sample.consistency_class ?? '' })}</Alert>
        </div>
      ) : null}
      {travelLate ? (
        <div className="mb-4">
          <Alert tone="warning">{t('samples.travelLate', { min: travel ?? 0, max: maxTruck ?? 0 })}</Alert>
        </div>
      ) : null}

      <PageBand
        image="/img/kupler.jpg"
        imagePosition="object-[70%_60%]"
        title={sample.sample_no}
        description={[sample.concrete_class, sample.consistency_class, sample.customer_name, sample.site_name, sample.structural_element].filter(Boolean).join(' · ')}
        stats={[
          { label: t('samples.f.sampledAt'), value: formatDate(locale, sample.sampled_at, 'short') },
          { label: t('samples.specimenCount'), value: specimens.length },
          ...(result28 != null ? [{ label: t('samples.result28'), value: formatNumber(result28, locale, 1), suffix: 'MPa' }] : []),
        ]}
      />

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader
              title={t('samples.conformityTitle')}
              description={t('samples.conformityIntro')}
              action={
                group && group.conformity !== 'no_data' ? (
                  <Badge tone={group.conformity === 'conforming' ? 'success' : 'danger'}>{t(`samples.conf.${group.conformity}` as MessageKey)}</Badge>
                ) : (
                  <Badge tone="neutral">{t('samples.conf.no_data')}</Badge>
                )
              }
            />
            {fck === null ? (
              <p className="text-sm text-concrete-500">{t('samples.noClass')}</p>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-graphite-700">{t('samples.fckLine', { cls: sample.concrete_class ?? '', fck })}</p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead className="text-left text-xs text-concrete-500">
                      <tr className="border-b border-concrete-200">
                        <th className="py-2 pr-3 font-medium">{t('samples.f.sampleNo')}</th>
                        <th className="py-2 pr-3 font-medium">{t('samples.setResult28')}</th>
                        <th className="py-2 pr-3 font-medium">{t('samples.setValidity')}</th>
                      </tr>
                    </thead>
                    <tbody className="tabular divide-y divide-concrete-100">
                      {groupRows.map((g) => (
                        <tr key={g.id} className={g.id === sample.id ? 'bg-accent-50/50' : undefined}>
                          <td className="py-2 pr-3">
                            <Link href={`/dashboard/samples/${g.id}`} className="font-semibold text-accent-700 hover:text-accent-600">
                              {g.no}
                            </Link>
                          </td>
                          <td className="py-2 pr-3 font-semibold text-graphite-900">{g.result?.fci != null ? `${formatNumber(g.result.fci, locale, 1)} MPa` : '—'}</td>
                          <td className="py-2 pr-3 text-graphite-700">{g.result ? t(reasonKey[g.result.reason]) : t('samples.waiting28')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {group && group.n > 0 ? (
                  <ul className="space-y-1 text-sm">
                    {group.meanCriterion ? (
                      <li className={group.meanCriterion.ok ? 'text-emerald-700' : 'text-red-700'}>
                        {group.meanCriterion.ok ? '✓' : '✗'}{' '}
                        {t('samples.crit1', { n: group.n, fcm: formatNumber(group.fcm ?? 0, locale, 1), req: formatNumber(group.meanCriterion.required, locale, 1) })}
                      </li>
                    ) : null}
                    {group.minCriterion ? (
                      <li className={group.minCriterion.ok ? 'text-emerald-700' : 'text-red-700'}>
                        {group.minCriterion.ok ? '✓' : '✗'}{' '}
                        {t('samples.crit2', { low: formatNumber(group.minCriterion.lowest, locale, 1), req: formatNumber(group.minCriterion.required, locale, 1) })}
                      </li>
                    ) : null}
                  </ul>
                ) : null}
                <p className="text-xs text-concrete-500">{t('samples.volumeNote')}</p>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title={t('samples.scheduleTitle')}
              description={t('samples.scheduleIntro')}
              action={<Badge tone={STATUS_TONE[sample.status]}>{t(`samples.status.${sample.status}` as MessageKey)}</Badge>}
            />
            <div className="space-y-5">
              {ages.map((age) => {
                const groupSpec = specimens.filter((s) => s.planned_test_age_days === age);
                const due = dueOn(sample.sampled_at, age);
                const set = sets.get(age);
                const waiting = groupSpec.filter((g) => g.status === 'curing' || g.status === 'ready');
                const session = sessions.find((s) => s.test_age_days === age);
                const late = waiting.length > 0 && due < today;
                return (
                  <div key={age} className="rounded-xl border border-concrete-200">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-concrete-200 bg-concrete-50 px-4 py-3">
                      <div>
                        <p className="font-display text-lg font-bold text-graphite-900">{t('samples.ageDays', { age })}</p>
                        <p className="text-xs text-concrete-500">
                          {t('samples.dueOn', { date: formatDate(locale, `${due}T12:00:00Z`, 'short') })}
                          {late ? <span className="ml-2 font-semibold text-red-600">{t('samples.late')}</span> : null}
                          {waiting.length > 0 && due === today ? <span className="ml-2 font-semibold text-amber-700">{t('samples.today')}</span> : null}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {set?.fci != null ? (
                          <span className="text-right">
                            <span className="block text-[11px] text-concrete-500">{t('samples.setResultShort')}</span>
                            <span className={cx('font-display tabular text-2xl font-bold', set.valid ? 'text-graphite-900' : 'text-red-600')}>
                              {formatNumber(set.fci, locale, 1)} MPa
                            </span>
                            {!set.valid ? <span className="block text-[11px] font-semibold text-red-600">{t(reasonKey[set.reason])}</span> : null}
                          </span>
                        ) : null}
                        {canTest && waiting.length > 0 ? (
                          <Link
                            href={`/dashboard/laboratory/test?sample=${sample.id}&age=${age}`}
                            className="press inline-flex h-9 items-center gap-2 rounded-lg bg-accent-500 px-3 text-sm font-semibold text-graphite-950 hover:bg-accent-400"
                          >
                            <Icons.lab width={16} height={16} /> {t('samples.enterResults')}
                          </Link>
                        ) : null}
                        {session && session.status === 'completed' && canApprove ? <ApproveButton id={session.id} /> : null}
                        {session?.status === 'approved' ? <Badge tone="success">{t('samples.approvedBadge')}</Badge> : null}
                      </div>
                    </div>
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-concrete-500">
                        <tr>
                          <th className="px-4 py-2 font-medium">#</th>
                          <th className="px-4 py-2 font-medium">{t('samples.f.specimenType')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.f.load')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.strength')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.density')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.f.status')}</th>
                        </tr>
                      </thead>
                      <tbody className="tabular divide-y divide-concrete-100">
                        {groupSpec.map((g) => {
                          const hit = resultBySpecimen.get(g.id);
                          const raw = hit?.r.raw_measurements as { max_load_kn?: number } | undefined;
                          const det = hit?.r.calc_details as { densityKgM3?: number | null } | null | undefined;
                          const out = hit?.r.status === 'invalidated';
                          return (
                            <tr key={g.id} className={out ? 'text-concrete-400' : undefined}>
                              <td className="px-4 py-2 font-semibold">{g.specimen_no}</td>
                              <td className="px-4 py-2">{t(`samples.types.${g.specimen_type}` as MessageKey)}</td>
                              <td className="px-4 py-2">{raw?.max_load_kn != null ? `${formatNumber(raw.max_load_kn, locale, 1)} kN` : '—'}</td>
                              <td className={cx('px-4 py-2 font-semibold', out ? 'line-through' : 'text-graphite-900')}>
                                {hit?.r.calc_value != null ? `${formatNumber(hit.r.calc_value, locale, 1)} MPa` : '—'}
                              </td>
                              <td className="px-4 py-2">{det?.densityKgM3 ? `${det.densityKgM3} kg/m³` : '—'}</td>
                              <td className="px-4 py-2">
                                {out ? (
                                  <span className="text-xs">
                                    {t('samples.excludedBadge')}: {hit?.r.invalidation_reason}
                                  </span>
                                ) : (
                                  <span className="flex flex-wrap items-center gap-2">
                                    <Badge tone={g.status === 'tested' ? 'success' : 'neutral'}>{t(`samples.specimenStatus.${g.status}` as MessageKey)}</Badge>
                                    {hit && canTest && session?.status !== 'approved' ? <ExcludeButton id={hit.r.id} /> : null}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t('samples.sectionFresh')} />
            <dl className="grid grid-cols-2 gap-4">
              {fresh.map((f) => (
                <div key={f.label}>
                  <dt className="text-xs text-concrete-500">{t(f.label)}</dt>
                  <dd
                    className={cx(
                      'font-display tabular text-xl font-bold',
                      f.label === 'samples.f.slump' && (slump === 'low' || slump === 'high') ? 'text-red-600' : 'text-graphite-900',
                    )}
                  >
                    {f.value != null ? `${formatNumber(f.value, locale, f.digits)} ${f.unit}` : '—'}
                  </dd>
                </div>
              ))}
            </dl>
            {sample.consistency_class ? (
              <p className="mt-3 text-xs text-concrete-500">
                {t('samples.f.consistency')}: {sample.consistency_class}
                {slump === 'ok' ? ` · ${t('samples.slumpOk')}` : ''}
              </p>
            ) : null}
          </Card>
          <Card>
            <CardHeader title={t('samples.sectionSample')} />
            <dl className="space-y-3 text-sm">
              {(
                [
                  ['samples.f.customer', sample.customer_name],
                  ['samples.f.site', sample.site_name],
                  ['samples.f.deliveryNote', sample.delivery_note_no],
                  ['samples.f.truckPlate', sample.truck_plate],
                  ['samples.f.truckTime', sample.truck_departure_time?.slice(0, 5) ?? null],
                  ['samples.f.truckArrival', sample.truck_arrival_time?.slice(0, 5) ?? null],
                  ['samples.travelTime', travel !== null ? t('samples.minutes', { min: travel }) : null],
                  ['samples.f.element', sample.structural_element],
                  ['samples.f.location', sample.sampling_location],
                  ['aggregate.f.notes', sample.notes],
                ] as [MessageKey, string | null][]
              ).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-concrete-100 pb-2 last:border-0">
                  <dt className="text-concrete-500">{t(label)}</dt>
                  <dd className={cx('text-right font-medium', label === 'samples.travelTime' && travelLate ? 'text-amber-700' : 'text-graphite-900')}>{value ?? '—'}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function SampleDetailPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; tested?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <SampleDetail {...props} />
    </Suspense>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/samples/[id]/approve-button.tsx`

```tsx
'use client';

import { useActionState } from 'react';

import { approveSessionAction } from '@/app/actions/samples';
import { useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { initialFormState } from '@/lib/form-state';

export function ApproveButton({ id }: { id: string }) {
  const [state, action] = useActionState(approveSessionAction, initialFormState);
  const t = useT();
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="dark" pendingLabel="…">
        {t('samples.approve')}
      </SubmitButton>
      {state.status === 'error' ? <span className="text-xs text-red-600">{state.message}</span> : null}
    </form>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/samples/[id]/exclude-button.tsx`

```tsx
'use client';

import { useActionState, useState } from 'react';

import { excludeResultAction } from '@/app/actions/samples';
import { useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

/** Leave a specimen out of the set result with a written reason. */
export function ExcludeButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(excludeResultAction, initialFormState);
  const t = useT();
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-concrete-500 underline hover:text-graphite-900">
        {t('samples.exclude')}
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <Input name="reason" autoComplete="off" placeholder={t('samples.excludeReason')} className="h-8 w-48" aria-label={t('samples.excludeReason')} />
      <SubmitButton variant="secondary" pendingLabel="…" className="h-8 px-2 text-xs">
        {t('samples.exclude')}
      </SubmitButton>
      {state.status === 'error' ? <span className="w-full text-xs text-red-600">{state.message}</span> : null}
    </form>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/samples/[id]/report/page.tsx`

```tsx
import { evaluateSet, fckFor, meanStrength, travelMinutes } from '@betoniq/calculations';
import { formatDate, type MessageKey } from '@betoniq/shared';
import { uuidSchema } from '@betoniq/validation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { Icons } from '@/components/icons';
import { Skeleton } from '@/components/ui';
import { requireActiveCompany, signedAssetUrl } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { dueOn, getSample } from '@/lib/samples';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { PrintButton } from './print-button';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.report') };
}

async function Report({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { company }, t, locale] = await Promise.all([params, requireActiveCompany(), getT(), getLocale()]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const data = await getSample(company.company_id, id);
  if (!data) notFound();
  const { sample, specimens, sessions } = data;
  const supabase = await createSupabaseServerClient();
  const { data: settings } = await supabase
    .from('company_settings')
    .select('display_name, logo_path, address, city, phone, email, report_title, report_footer, signatory_labels, brand_primary_color')
    .eq('company_id', company.company_id)
    .maybeSingle();
  const logo = await signedAssetUrl(settings?.logo_path);
  const signatories = (settings?.signatory_labels as string[] | null) ?? [];
  const color = settings?.brand_primary_color ?? '#21C4C4';
  const resultBySpecimen = new Map(sessions.flatMap((s) => s.results.map((r) => [r.sample_specimen_id, r] as const)));
  const ages = [...new Set(specimens.map((s) => s.planned_test_age_days).filter((a): a is number => a !== null))].sort((a, b) => a - b);
  const fck = fckFor(sample.concrete_class, specimens[0]?.specimen_type ?? 'cube_150');
  const fm = sample.field_measurements;
  const travel = travelMinutes(sample.truck_departure_time, sample.truck_arrival_time);
  // Set results per age; the valid 7-day result feeds the 28-day rule.
  const setByAge = new Map<number, ReturnType<typeof evaluateSet> | null>();
  for (const age of ages) {
    const vals = specimens
      .filter((s) => s.planned_test_age_days === age)
      .map((g) => resultBySpecimen.get(g.id))
      .filter((r) => r && r.status !== 'invalidated' && r.calc_value != null)
      .map((r) => r!.calc_value!);
    const seven = age === 28 && setByAge.get(7)?.valid ? setByAge.get(7)!.fci : null;
    setByAge.set(age, vals.length ? evaluateSet(vals, seven) : null);
  }

  const info: [MessageKey, string | null][] = [
    ['samples.f.sampleNo', sample.sample_no],
    ['samples.f.sampledAt', new Date(sample.sampled_at).toLocaleString(locale === 'en' ? 'en-GB' : 'tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' })],
    ['samples.f.concreteClass', sample.concrete_class],
    ['samples.f.consistency', sample.consistency_class],
    ['samples.f.customer', sample.customer_name],
    ['samples.f.site', sample.site_name],
    ['samples.f.element', sample.structural_element],
    ['samples.f.deliveryNote', sample.delivery_note_no],
    ['samples.f.truckPlate', sample.truck_plate],
    ['samples.f.truckTime', sample.truck_departure_time?.slice(0, 5) ?? null],
    ['samples.f.truckArrival', sample.truck_arrival_time?.slice(0, 5) ?? null],
    ['samples.travelTime', travel !== null ? t('samples.minutes', { min: travel }) : null],
  ];
  const freshRows: [MessageKey, string | null][] = [
    ['samples.f.slump', fm.slump_mm != null ? `${fm.slump_mm} mm` : null],
    ['samples.f.concreteTemp', fm.concrete_temp_c != null ? `${formatNumber(fm.concrete_temp_c, locale, 1)} °C` : null],
    ['samples.f.ambientTemp', fm.ambient_temp_c != null ? `${formatNumber(fm.ambient_temp_c, locale, 1)} °C` : null],
    ['samples.f.air', fm.air_content_pct != null ? `%${formatNumber(fm.air_content_pct, locale, 1)}` : null],
    ['samples.f.freshDensity', fm.fresh_density_kg_m3 != null ? `${fm.fresh_density_kg_m3} kg/m³` : null],
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/dashboard/samples/${sample.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-concrete-500 hover:text-graphite-900">
          <Icons.arrowRight width={16} height={16} className="rotate-180" /> {sample.sample_no}
        </Link>
        <PrintButton />
      </div>

      <article className="mx-auto max-w-[210mm] bg-white p-8 text-[13px] text-graphite-900 shadow-sm ring-1 ring-concrete-200 print:p-0 print:shadow-none print:ring-0">
        <header className="flex items-start justify-between gap-6 border-b-4 pb-4" style={{ borderColor: color }}>
          <div className="flex items-center gap-4">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="h-14 w-auto object-contain" />
            ) : null}
            <div>
              <p className="text-lg font-bold">{settings?.display_name ?? company.company_name}</p>
              <p className="text-xs text-concrete-600">{[settings?.address, settings?.city, settings?.phone, settings?.email].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-base font-bold">{settings?.report_title || t('samples.reportTitle')}</p>
            <p className="text-xs text-concrete-600">{t('samples.reportDate', { date: formatDate(locale, new Date().toISOString(), 'short') })}</p>
          </div>
        </header>

        <section className="mt-5 grid grid-cols-2 gap-x-8 gap-y-1.5">
          {info.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-concrete-100 py-1">
              <span className="text-concrete-600">{t(k)}</span>
              <span className="text-right font-semibold">{v ?? '—'}</span>
            </div>
          ))}
        </section>

        <h2 className="mt-6 mb-2 text-sm font-bold uppercase tracking-wide" style={{ color }}>
          {t('samples.sectionFresh')}
        </h2>
        <div className="grid grid-cols-5 gap-2">
          {freshRows.map(([k, v]) => (
            <div key={k} className="rounded border border-concrete-200 p-2">
              <p className="text-[11px] text-concrete-600">{t(k)}</p>
              <p className="font-bold">{v ?? '—'}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-6 mb-2 text-sm font-bold uppercase tracking-wide" style={{ color }}>
          {t('samples.reportResults')}
        </h2>
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="bg-concrete-100 text-left">
              <th className="border border-concrete-200 px-2 py-1">{t('samples.f.age')}</th>
              <th className="border border-concrete-200 px-2 py-1">{t('samples.dueShort')}</th>
              <th className="border border-concrete-200 px-2 py-1">#</th>
              <th className="border border-concrete-200 px-2 py-1">{t('samples.f.specimenType')}</th>
              <th className="border border-concrete-200 px-2 py-1">{t('samples.f.load')} (kN)</th>
              <th className="border border-concrete-200 px-2 py-1">{t('samples.strength')} (MPa)</th>
              <th className="border border-concrete-200 px-2 py-1">{t('samples.density')} (kg/m³)</th>
              <th className="border border-concrete-200 px-2 py-1">{t('samples.setResultShort')} (MPa)</th>
            </tr>
          </thead>
          <tbody>
            {ages.flatMap((age) => {
              const group = specimens.filter((s) => s.planned_test_age_days === age);
              const values = group
                .map((g) => resultBySpecimen.get(g.id))
                .filter((r) => r && r.status !== 'invalidated' && r.calc_value != null)
                .map((r) => r!.calc_value!);
              const set = setByAge.get(age) ?? null;
              return group.map((g, i) => {
                const r = resultBySpecimen.get(g.id);
                const raw = r?.raw_measurements as { max_load_kn?: number } | undefined;
                const det = r?.calc_details as { densityKgM3?: number | null } | null | undefined;
                const out = r?.status === 'invalidated';
                return (
                  <tr key={g.id} className={out ? 'text-concrete-400' : undefined}>
                    {i === 0 ? (
                      <>
                        <td rowSpan={group.length} className="border border-concrete-200 px-2 py-1 font-bold">
                          {age}
                        </td>
                        <td rowSpan={group.length} className="border border-concrete-200 px-2 py-1">
                          {formatDate(locale, `${dueOn(sample.sampled_at, age)}T12:00:00Z`, 'short')}
                        </td>
                      </>
                    ) : null}
                    <td className="border border-concrete-200 px-2 py-1">{g.specimen_no}</td>
                    <td className="border border-concrete-200 px-2 py-1">{t(`samples.types.${g.specimen_type}` as MessageKey)}</td>
                    <td className="border border-concrete-200 px-2 py-1">{raw?.max_load_kn != null ? formatNumber(raw.max_load_kn, locale, 1) : '—'}</td>
                    <td className={`border border-concrete-200 px-2 py-1 font-semibold ${out ? 'line-through' : ''}`}>
                      {r?.calc_value != null ? formatNumber(r.calc_value, locale, 1) : '—'}
                      {out ? ` (${t('samples.excludedBadge')})` : ''}
                    </td>
                    <td className="border border-concrete-200 px-2 py-1">{det?.densityKgM3 ?? '—'}</td>
                    {i === 0 ? (
                      <td rowSpan={group.length} className="border border-concrete-200 px-2 py-1 font-bold">
                        {set?.fci != null ? formatNumber(set.fci, locale, 1) : meanStrength(values) ?? '—'}
                        {set && !set.valid ? <span className="block text-[10px] font-normal text-red-600">{t('samples.invalidShort')}</span> : null}
                      </td>
                    ) : null}
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
        {fck !== null ? <p className="mt-2 text-[11px] text-concrete-600">{t('samples.fckLine', { cls: sample.concrete_class ?? '', fck })}</p> : null}
        <p className="mt-1 text-[11px] text-concrete-600">{t('samples.reportMethod')}</p>

        {signatories.length ? (
          <section className="mt-10 grid gap-6" style={{ gridTemplateColumns: `repeat(${signatories.length}, minmax(0, 1fr))` }}>
            {signatories.map((s) => (
              <div key={s} className="text-center">
                <div className="mb-1 h-14 border-b border-concrete-400" />
                <p className="text-[11px] font-semibold">{s}</p>
              </div>
            ))}
          </section>
        ) : null}

        {settings?.report_footer ? <footer className="mt-8 border-t border-concrete-200 pt-2 text-[10px] text-concrete-600">{settings.report_footer}</footer> : null}
      </article>
    </>
  );
}

export default function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Report params={params} />
    </Suspense>
  );
}
```

---

## 6. Web: Laboratuvar / Kırım

### `apps/admin/src/app/(dashboard)/dashboard/laboratory/page.tsx`

```tsx
import { formatDate } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton, cx } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { listDueGroups, todayTr } from '@/lib/samples';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.labTitle') };
}

type Group = {
  key: string;
  sampleId: string;
  sampleNo: string;
  age: number;
  due: string;
  count: number;
  label: string;
};

async function LabContent() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const { today } = todayTr();
  const in7 = new Date(Date.parse(`${today}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  const in60 = new Date(Date.parse(`${today}T12:00:00Z`) + 60 * 86_400_000).toISOString().slice(0, 10);
  // Everything due within 60 days; "later" is shown as a count-limited list.
  const due = await listDueGroups(company.company_id, in60);
  if (!due) return <Alert tone="error">{t('samples.loadError')}</Alert>;

  const groups: Group[] = due.map((d) => ({
    key: `${d.sample_id}-${d.age_days}`,
    sampleId: d.sample_id,
    sampleNo: d.sample_no,
    age: d.age_days,
    due: d.due_on,
    count: d.specimen_count,
    label: [d.concrete_class, d.customer_name, d.site_name].filter(Boolean).join(' · '),
  }));
  const late = groups.filter((g) => g.due < today);
  const todays = groups.filter((g) => g.due === today);
  const soon = groups.filter((g) => g.due > today && g.due <= in7);
  const later = groups.filter((g) => g.due > in7);
  const canTest = permissions.has('lab.write');

  const section = (title: string, items: Group[], tone: 'danger' | 'warning' | 'accent' | 'neutral', empty: string) => (
    <Card>
      <CardHeader title={title} action={<Badge tone={tone}>{items.length}</Badge>} />
      {items.length === 0 ? (
        <p className="text-sm text-concrete-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-concrete-200">
          {items.map((g) => (
            <li key={g.key} className="flex flex-wrap items-center gap-4 py-3">
              <span
                className={cx(
                  'flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl font-display font-bold',
                  tone === 'danger' ? 'bg-red-50 text-red-700' : tone === 'warning' ? 'bg-amber-50 text-amber-800' : 'bg-graphite-900 text-accent-400',
                )}
              >
                <span className="text-lg leading-none">{g.age}</span>
                <span className="text-[10px] font-medium">{t('samples.dayShort')}</span>
              </span>
              <span className="min-w-0 flex-1">
                <Link href={`/dashboard/samples/${g.sampleId}`} className="font-display font-bold text-graphite-900 hover:text-accent-700">
                  {g.sampleNo}
                </Link>
                <span className="block text-sm text-concrete-500">
                  {formatDate(locale, `${g.due}T12:00:00Z`, 'short')} · {t('samples.specimensCount', { count: g.count })}
                  {g.label ? ` · ${g.label}` : ''}
                </span>
              </span>
              {canTest ? (
                <Link
                  href={`/dashboard/laboratory/test?sample=${g.sampleId}&age=${g.age}`}
                  className="press inline-flex h-9 items-center gap-2 rounded-lg bg-accent-500 px-3 text-sm font-semibold text-graphite-950 hover:bg-accent-400"
                >
                  <Icons.lab width={16} height={16} /> {t('samples.enterResults')}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  return (
    <>
      <PageBand
        image="/img/lab-sicaklik.jpg"
        title={t('samples.labTitle')}
        description={t('samples.labIntro')}
        stats={[
          { label: t('samples.late'), value: late.length },
          { label: t('samples.today'), value: todays.length },
          { label: t('samples.next7'), value: soon.length },
        ]}
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {section(t('samples.late'), late, 'danger', t('samples.noneLate'))}
        {section(t('samples.today'), todays, 'warning', t('samples.noneToday'))}
        {section(t('samples.next7'), soon, 'accent', t('samples.noneSoon'))}
        {section(t('samples.laterTitle'), later, 'neutral', t('samples.noneLater'))}
      </div>
    </>
  );
}

export default function LaboratoryPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <LabContent />
    </Suspense>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/laboratory/test/page.tsx`

```tsx
import { formatDate } from '@betoniq/shared';
import { uuidSchema } from '@betoniq/validation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { Alert, PageHeader, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { dueOn, getSample, nowLocalInput } from '@/lib/samples';

import { TestForm } from './test-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.enterResults') };
}

async function TestContent({ searchParams }: { searchParams: Promise<{ sample?: string; age?: string }> }) {
  const [{ sample: sampleId, age: ageText }, { company, permissions }, t, locale] = await Promise.all([
    searchParams,
    requireActiveCompany(),
    getT(),
    getLocale(),
  ]);
  const age = Number(ageText);
  if (!uuidSchema.safeParse(sampleId).success || !Number.isInteger(age)) notFound();
  if (!permissions.has('lab.write')) return <Alert tone="info">{t('samples.labWriterRequired')}</Alert>;
  const data = await getSample(company.company_id, sampleId!);
  if (!data) notFound();
  const waiting = data.specimens.filter((s) => s.planned_test_age_days === age && (s.status === 'curing' || s.status === 'ready'));

  return (
    <>
      <Link href={`/dashboard/samples/${data.sample.id}`} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-concrete-500 hover:text-graphite-900">
        <Icons.arrowRight width={16} height={16} className="rotate-180" /> {data.sample.sample_no}
      </Link>
      <PageHeader
        title={t('samples.testTitle', { no: data.sample.sample_no, age })}
        description={[
          data.sample.concrete_class,
          t('samples.dueOn', { date: formatDate(locale, `${dueOn(data.sample.sampled_at, age)}T12:00:00Z`, 'short') }),
          data.sample.site_name,
        ]
          .filter(Boolean)
          .join(' · ')}
      />
      {waiting.length === 0 ? (
        <Alert tone="info">{t('samples.nothingToTest')}</Alert>
      ) : (
        <TestForm sampleId={data.sample.id} age={age} specimens={waiting} now={nowLocalInput()} />
      )}
    </>
  );
}

export default function TestPage({ searchParams }: { searchParams: Promise<{ sample?: string; age?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <TestContent searchParams={searchParams} />
    </Suspense>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/laboratory/test/test-form.tsx`

```tsx
'use client';

import { calculateCompressiveStrength, meanStrength, type SpecimenType } from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import { useActionState, useState } from 'react';

import { recordCompressiveTestsAction } from '@/app/actions/samples';
import { formatNumber } from '@/components/aggregate-charts';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Card, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

type Specimen = { id: string; specimen_no: number; specimen_type: string };
type Row = { load: string; a: string; b: string; h: string; m: string };

const num = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export function TestForm({ sampleId, age, specimens, now }: { sampleId: string; age: number; specimens: Specimen[]; now: string }) {
  const [state, formAction, pending] = useActionState(recordCompressiveTestsAction, initialFormState);
  const t = useT();
  const m = useMessage();
  const locale = useLocale();
  const [rows, setRows] = useState<Record<string, Row>>({});
  const set = (id: string, key: keyof Row, v: string) =>
    setRows((p) => ({ ...p, [id]: { ...(p[id] ?? { load: '', a: '', b: '', h: '', m: '' }), [key]: v } }));

  const strengths = specimens.map((s) => {
    const r = rows[s.id];
    const load = r ? num(r.load) : null;
    if (!r || load === null || load <= 0) return null;
    try {
      return calculateCompressiveStrength({
        specimenType: s.specimen_type as SpecimenType,
        loadKn: load,
        sideAMm: num(r.a),
        sideBMm: num(r.b),
        heightMm: num(r.h),
        massG: num(r.m),
      });
    } catch {
      return null;
    }
  });
  const mean = meanStrength(strengths.filter((x) => x !== null).map((x) => x!.strengthMpa));

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-6" noValidate autoComplete="off">
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      <input type="hidden" name="sample_id" value={sampleId} />
      <input type="hidden" name="age_days" value={age} />

      <Card>
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <Field label={t('samples.f.testedAt')} name="tested_at" error={m(state.fieldErrors?.tested_at)}>
            <Input name="tested_at" type="datetime-local" defaultValue={now} />
          </Field>
          <div className="flex items-end justify-end">
            <div className="text-right">
              <p className="text-xs text-concrete-500">{t('samples.mean')}</p>
              <p className="font-display tabular text-4xl font-bold text-graphite-900">
                {mean !== null ? formatNumber(mean, locale, 1) : '—'} <span className="text-lg text-concrete-500">MPa</span>
              </p>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="text-left text-xs text-concrete-500">
              <tr className="border-b border-concrete-200">
                <th className="py-2 pr-2 font-medium">#</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.load')} (kN)</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.sideA')} (mm)</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.sideB')} (mm)</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.height')} (mm)</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.mass')} (g)</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.failure')}</th>
                <th className="py-2 pr-2 text-right font-medium">{t('samples.strength')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-concrete-100">
              {specimens.map((s, i) => {
                const r = rows[s.id] ?? { load: '', a: '', b: '', h: '', m: '' };
                const res = strengths[i];
                const cyl = s.specimen_type.startsWith('cylinder');
                const cell = (key: keyof Row, name: string, placeholder?: string, disabled?: boolean) => (
                  <td className="py-1.5 pr-2">
                    <Input
                      name={`${name}_${s.id}`}
                      aria-label={`${s.specimen_no} ${key}`}
                      inputMode="decimal"
                      value={r[key]}
                      placeholder={placeholder}
                      disabled={disabled}
                      onChange={(e) => set(s.id, key, e.target.value)}
                      className="h-9"
                    />
                  </td>
                );
                return (
                  <tr key={s.id}>
                    <td className="py-1.5 pr-2">
                      <input type="hidden" name="specimen_id" value={s.id} />
                      <span className="font-display font-bold text-graphite-900">{s.specimen_no}</span>
                      <span className="block text-[11px] text-concrete-400">{t(`samples.types.${s.specimen_type}` as MessageKey)}</span>
                    </td>
                    {cell('load', 'load')}
                    {cell('a', 'a', t('samples.nominal'))}
                    {cell('b', 'b', cyl ? '—' : t('samples.nominal'), cyl)}
                    {cell('h', 'h', t('samples.nominal'))}
                    {cell('m', 'm')}
                    <td className="py-1.5 pr-2">
                      <select name={`fail_${s.id}`} aria-label={t('samples.f.failure')} defaultValue="satisfactory" className="h-9 rounded-md border border-concrete-300 bg-white px-2 text-xs">
                        <option value="satisfactory">{t('samples.failureOk')}</option>
                        <option value="unsatisfactory">{t('samples.failureBad')}</option>
                      </select>
                    </td>
                    <td className="tabular py-1.5 pr-2 text-right">
                      <span className="font-display text-lg font-bold text-graphite-900">{res ? formatNumber(res.strengthMpa, locale, 1) : '—'}</span>
                      {res?.densityKgM3 ? <span className="block text-[11px] text-concrete-500">{res.densityKgM3} kg/m³</span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-concrete-500">{t('samples.testHint')}</p>
      </Card>

      <Card>
        <Field label={t('aggregate.f.notes')} name="notes">
          <Textarea name="notes" rows={2} />
        </Field>
      </Card>

      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {t('samples.saveResults')}
      </SubmitButton>
    </form>
  );
}
```

---

## 7. Web: Agrega

### `apps/admin/src/app/(dashboard)/dashboard/aggregate/page.tsx`

```tsx
import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { Icons } from '@/components/icons';
import { CrewArt, EmptyState, SpecimensArt } from '@/components/illustrations';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton, cx } from '@/components/ui';
import { fractionLabel, listAggregates, listPlantOptions, listTests, requestTime, type TestView } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';

import { NewAggregateForm } from './aggregate-forms';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('aggregate.metaTitle') };
}

const DAY = 86_400_000;

function ResultChip({ test, locale, t }: { test: TestView | undefined; locale: 'tr' | 'en'; t: Awaited<ReturnType<typeof getT>> }) {
  if (!test || !test.calc) return <span className="text-xs text-concrete-400">—</span>;
  const value =
    test.code === 'AGG_SIEVE'
      ? `${t('aggregate.fines')} %${formatNumber((test.calc as { finesPct: number }).finesPct, locale)}`
      : `MB ${formatNumber((test.calc as { mbValue: number }).mbValue, locale, 2)}`;
  const tone = test.conformity === 'conforming' ? 'success' : test.conformity === 'nonconforming' ? 'danger' : 'neutral';
  return (
    <span className="flex flex-col items-start gap-1">
      <Badge tone={tone}>{value}</Badge>
      <span className="text-[11px] text-concrete-400">{formatDate(locale, test.tested_at, 'short')}</span>
    </span>
  );
}

async function AggregatesContent() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const [aggregates, tests, plants] = await Promise.all([
    listAggregates(company.company_id),
    listTests(company.company_id, { limit: 300 }),
    listPlantOptions(company.company_id),
  ]);
  if (!aggregates || !tests) return <Alert tone="error">{t('aggregate.loadError')}</Alert>;

  const canWrite = permissions.has('aggregate.write');
  const valid = tests.filter((x) => x.status !== 'invalidated');
  const last = (id: string, code: TestView['code']) => valid.find((x) => x.aggregate_source_id === id && x.code === code);
  const now = requestTime();
  const overdue = (a: (typeof aggregates)[number]) => {
    if (!a.is_active || !a.test_interval_days) return false;
    const latest = valid.find((x) => x.aggregate_source_id === a.id);
    return !latest?.tested_at || now - Date.parse(latest.tested_at) > a.test_interval_days * DAY;
  };
  const active = aggregates.filter((a) => a.is_active);
  const bad30 = valid.filter((x) => x.conformity === 'nonconforming' && x.tested_at && now - Date.parse(x.tested_at) <= 30 * DAY).length;

  return (
    <>
      <PageBand
        image="/img/beton-doku.jpg"
        title={t('aggregate.title')}
        description={t('aggregate.intro')}
        stats={[
          { label: t('aggregate.statActive'), value: active.length },
          { label: t('aggregate.statOverdue'), value: active.filter(overdue).length },
          { label: t('aggregate.statBad30'), value: bad30 },
        ]}
        actions={
          canWrite && active.length > 0 ? (
            <>
              <Link href="/dashboard/aggregate/sieve" className="press inline-flex h-10 items-center gap-2 rounded-lg bg-accent-500 px-4 text-sm font-semibold text-graphite-950 hover:bg-accent-400">
                <Icons.sieve width={18} height={18} /> {t('aggregate.newSieve')}
              </Link>
              <Link href="/dashboard/aggregate/methylene-blue" className="press inline-flex h-10 items-center gap-2 rounded-lg bg-white/10 px-4 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/15">
                <Icons.drop width={18} height={18} /> {t('aggregate.newMb')}
              </Link>
            </>
          ) : undefined
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t('aggregate.listTitle')} description={t('aggregate.listIntro')} />
          {aggregates.length === 0 ? (
            <EmptyState art={<SpecimensArt />} title={t('aggregate.emptyTitle')} text={canWrite ? t('aggregate.emptyWriter') : t('aggregate.emptyReader')} />
          ) : (
            <ul className="divide-y divide-concrete-200">
              {aggregates.map((a) => {
                const fraction = fractionLabel(a.size_fraction);
                const late = overdue(a);
                const hasLimits = (a.limits.sieve?.length ?? 0) > 0 || a.limits.maxFinesPct != null || a.limits.maxMbValue != null;
                return (
                  <li key={a.id}>
                    <Link href={`/dashboard/aggregate/${a.id}`} className="lift -mx-2 flex flex-wrap items-center gap-4 rounded-xl px-2 py-4 hover:bg-concrete-50">
                      <span
                        aria-hidden="true"
                        className={cx(
                          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                          a.is_active ? 'bg-graphite-900 text-accent-400' : 'bg-concrete-100 text-concrete-400',
                        )}
                      >
                        <Icons.aggregate />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 font-semibold text-graphite-900">
                          {a.name}
                          {fraction ? (
                            <span className="font-display rounded-md bg-concrete-100 px-2 py-0.5 text-xs font-bold text-graphite-700">{fraction}</span>
                          ) : null}
                          {!a.is_active ? <Badge tone="neutral">{t('aggregate.archived')}</Badge> : null}
                          {late ? <Badge tone="warning">{t('aggregate.overdue')}</Badge> : null}
                          {!hasLimits && a.is_active ? <Badge tone="neutral">{t('aggregate.noLimitsBadge')}</Badge> : null}
                        </span>
                        <span className="mt-0.5 block text-sm text-concrete-500">
                          {t(`aggregate.types.${a.material_type}` as MessageKey)}
                          {a.supplier_name ? ` · ${a.supplier_name}` : ''}
                        </span>
                      </span>
                      <span className="flex gap-6">
                        <span>
                          <span className="mb-1 block text-[11px] text-concrete-400">{t('aggregate.nav.sieve')}</span>
                          <ResultChip test={last(a.id, 'AGG_SIEVE')} locale={locale} t={t} />
                        </span>
                        <span>
                          <span className="mb-1 block text-[11px] text-concrete-400">{t('aggregate.nav.mb')}</span>
                          <ResultChip test={last(a.id, 'AGG_METHYLENE_BLUE')} locale={locale} t={t} />
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card className="xl:sticky xl:top-24">
          <CardHeader title={t('aggregate.newTitle')} description={t('aggregate.newIntro')} />
          {canWrite ? (
            <NewAggregateForm plants={plants} />
          ) : (
            <EmptyState art={<CrewArt />} title={t('team.adminRequiredTitle')} text={t('aggregate.writerRequired')} />
          )}
        </Card>
      </div>
    </>
  );
}

export default function AggregatesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <AggregatesContent />
    </Suspense>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/aggregate/[id]/page.tsx`

```tsx
import { referenceEnvelope, type SieveResult } from '@betoniq/calculations';
import { formatDate, type MessageKey } from '@betoniq/shared';
import { uuidSchema } from '@betoniq/validation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { GradingChart, TrendChart } from '@/components/aggregate-charts';
import { Icons } from '@/components/icons';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { fractionLabel, getAggregate, parseFraction, listPlantOptions, listTests, toClientTest } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';

import { EditAggregateForm } from '../aggregate-forms';
import { LimitsForm } from '../limits-form';
import { TestList } from '../test-list';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('aggregate.metaTitle') };
}

async function AggregateDetail({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { company, permissions }, t, locale] = await Promise.all([params, requireActiveCompany(), getT(), getLocale()]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const [aggregate, tests, plants] = await Promise.all([
    getAggregate(company.company_id, id),
    listTests(company.company_id, { aggregateId: id, limit: 100 }),
    listPlantOptions(company.company_id),
  ]);
  if (!aggregate) notFound();
  if (!tests) return <Alert tone="error">{t('aggregate.loadError')}</Alert>;

  const canWrite = permissions.has('aggregate.write');
  const fraction = fractionLabel(aggregate.size_fraction);
  const valid = tests.filter((x) => x.status !== 'invalidated');
  const sieveTests = valid.filter((x) => x.code === 'AGG_SIEVE' && x.calc).slice(0, 5);
  const mbTests = valid
    .filter((x) => x.code === 'AGG_METHYLENE_BLUE' && x.calc)
    .slice(0, 20)
    .reverse();
  const envelope = (aggregate.limits.sieve ?? []).map((l) => ({ sizeMm: l.sizeMm, min: l.minPassingPct ?? null, max: l.maxPassingPct ?? null }));
  const fr = parseFraction(aggregate.size_fraction);
  const reference = referenceEnvelope(aggregate.limits, fr?.d ?? null, fr?.D ?? null);
  const hasOwn = envelope.length > 0 || aggregate.limits.maxFinesPct != null || aggregate.limits.maxMbValue != null;
  const sieves = [...new Set(sieveTests.flatMap((x) => (x.calc as SieveResult).rows.map((r) => r.sizeMm)))];

  return (
    <>
      <Link href="/dashboard/aggregate" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-concrete-500 hover:text-graphite-900">
        <Icons.arrowRight width={16} height={16} className="rotate-180" /> {t('aggregate.backToList')}
      </Link>
      <PageBand
        image="/img/beton-doku.jpg"
        title={fraction ? `${aggregate.name} · ${fraction}` : aggregate.name}
        description={[t(`aggregate.types.${aggregate.material_type}` as MessageKey), aggregate.supplier_name, aggregate.quarry_location]
          .filter(Boolean)
          .join(' · ')}
        stats={[
          { label: t('aggregate.nav.sieve'), value: tests.filter((x) => x.code === 'AGG_SIEVE').length },
          { label: t('aggregate.nav.mb'), value: tests.filter((x) => x.code === 'AGG_METHYLENE_BLUE').length },
        ]}
        actions={
          canWrite && aggregate.is_active ? (
            <>
              <a href="#sinirlar" className="press inline-flex h-10 items-center gap-2 rounded-lg bg-white/10 px-4 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/15">
                {t('aggregate.editLimits')}
              </a>
              <Link href={`/dashboard/aggregate/sieve?a=${aggregate.id}`} className="press inline-flex h-10 items-center gap-2 rounded-lg bg-accent-500 px-4 text-sm font-semibold text-graphite-950 hover:bg-accent-400">
                <Icons.sieve width={18} height={18} /> {t('aggregate.newSieve')}
              </Link>
              <Link href={`/dashboard/aggregate/methylene-blue?a=${aggregate.id}`} className="press inline-flex h-10 items-center gap-2 rounded-lg bg-white/10 px-4 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/15">
                <Icons.drop width={18} height={18} /> {t('aggregate.newMb')}
              </Link>
            </>
          ) : undefined
        }
      />

      {!hasOwn && !aggregate.limits.standardGrading ? (
        <div className="mb-6">
          <Alert tone="warning">
            {t('aggregate.noLimitsYet')}{' '}
            <a href="#sinirlar" className="font-semibold underline">
              {t('aggregate.enterLimits')}
            </a>
          </Alert>
        </div>
      ) : null}
      <div className="grid items-start gap-6 xl:grid-cols-5">
        <div className="order-2 space-y-6 xl:order-1 xl:col-span-3">
          <Card>
            <CardHeader title={t('aggregate.gradingCurve')} description={t('aggregate.gradingHistoryIntro')} />
            {sieveTests.length > 0 && sieves.length >= 2 ? (
              <GradingChart
                sieves={sieves}
                envelope={envelope}
                reference={reference}
                legend={{ own: t('aggregate.legendOwn'), reference: t('aggregate.legendStd'), latest: t('aggregate.legendLatest'), earlier: t('aggregate.legendEarlier') }}
                locale={locale}
                title={t('aggregate.gradingCurve')}
                series={sieveTests.map((x, i) => ({
                  id: x.id,
                  label: formatDate(locale, x.tested_at, 'short'),
                  points: (x.calc as SieveResult).rows,
                  highlight: i === 0,
                }))}
              />
            ) : (
              <p className="text-sm text-concrete-500">{t('aggregate.noSieveYet')}</p>
            )}
          </Card>
          <Card>
            <CardHeader title={t('aggregate.mbTrend')} />
            {mbTests.length > 0 ? (
              <TrendChart
                locale={locale}
                unit="g/kg"
                title={t('aggregate.mbTrend')}
                limit={aggregate.limits.maxMbValue ?? null}
                points={mbTests.map((x) => ({
                  id: x.id,
                  label: formatDate(locale, x.tested_at, 'short').slice(0, 5),
                  value: (x.calc as { mbValue: number }).mbValue,
                  bad: x.conformity === 'nonconforming',
                }))}
              />
            ) : (
              <p className="text-sm text-concrete-500">{t('aggregate.noMbYet')}</p>
            )}
          </Card>
          <Card>
            <CardHeader title={t('aggregate.allTests')} />
            {tests.length === 0 ? (
              <p className="text-sm text-concrete-500">{t('aggregate.noTestsYet')}</p>
            ) : (
              <TestList tests={tests.map(toClientTest)} canWrite={canWrite} showAggregate={false} />
            )}
          </Card>
        </div>
        <div className="order-1 space-y-6 xl:order-2 xl:col-span-2">
          <Card className="scroll-mt-24" id="sinirlar">
            <CardHeader title={t('aggregate.limitsTitle')} />
            <LimitsForm value={aggregate} readOnly={!canWrite} />
          </Card>
          {canWrite ? (
            <Card>
              <CardHeader title={t('aggregate.editTitle')} />
              <EditAggregateForm value={aggregate} plants={plants} />
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

export default function AggregateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <AggregateDetail params={params} />
    </Suspense>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/aggregate/aggregate-forms.tsx`

```tsx
'use client';

import type { AggregateLimits } from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import { useActionState } from 'react';

import { createAggregateAction, setAggregateActiveAction, updateAggregateAction } from '@/app/actions/aggregate';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input, Textarea } from '@/components/ui';
import { initialFormState, type FormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

export const AGGREGATE_TYPE_KEYS = ['natural_sand', 'crushed_sand', 'crushed_stone', 'gravel', 'filler', 'other'] as const;

export type AggregateFormValue = {
  id: string;
  name: string;
  supplier_name: string | null;
  quarry_location: string | null;
  material_type: string;
  size_fraction: string | null;
  plant_id: string | null;
  is_active: boolean;
  limits: AggregateLimits;
  test_interval_days: number | null;
  notes: string | null;
};

export type PlantOption = { id: string; name: string };

export const selectClass =
  'block h-10 w-full rounded-md border border-concrete-300 bg-white px-3 text-sm text-graphite-900 shadow-sm focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/30';

function fraction(value: string | null): { lower: string; upper: string } {
  const m = value ? /^([0-9.]+)-([0-9.]+)$/.exec(value) : null;
  return { lower: m?.[1] ?? '', upper: m?.[2] ?? '' };
}

function AggregateFields({ value, state, plants }: { value?: AggregateFormValue; state: FormState; plants: PlantOption[] }) {
  const e = state.fieldErrors ?? {};
  const t = useT();
  const m = useMessage();
  const f = fraction(value?.size_fraction ?? null);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label={t('aggregate.f.name')} name="name" error={m(e.name)} hint={t('aggregate.nameHint')}>
          <Input name="name" defaultValue={value?.name} required invalid={Boolean(e.name)} />
        </Field>
      </div>
      <Field label={t('aggregate.f.type')} name="material_type" error={m(e.material_type)}>
        <select id="material_type" name="material_type" defaultValue={value?.material_type ?? 'crushed_sand'} className={selectClass}>
          {AGGREGATE_TYPE_KEYS.map((k) => (
            <option key={k} value={k}>
              {t(`aggregate.types.${k}` as MessageKey)}
            </option>
          ))}
        </select>
      </Field>
      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-graphite-800">{t('aggregate.f.fraction')}</span>
        <div className="flex items-center gap-2">
          <Input name="size_lower" aria-label={t('aggregate.f.sizeLower')} inputMode="decimal" defaultValue={f.lower} placeholder="0" invalid={Boolean(e.size_lower)} />
          <span className="text-concrete-400">/</span>
          <Input name="size_upper" aria-label={t('aggregate.f.sizeUpper')} inputMode="decimal" defaultValue={f.upper} placeholder="4" invalid={Boolean(e.size_upper)} />
          <span className="text-sm text-concrete-500">mm</span>
        </div>
        {e.size_upper || e.size_lower ? (
          <p className="text-xs font-medium text-red-600">{m(e.size_upper ?? e.size_lower)}</p>
        ) : (
          <p className="text-xs text-concrete-500">{t('aggregate.fractionHint')}</p>
        )}
      </div>
      <Field label={t('aggregate.f.supplier')} name="supplier_name" error={m(e.supplier_name)}>
        <Input name="supplier_name" defaultValue={value?.supplier_name ?? ''} invalid={Boolean(e.supplier_name)} />
      </Field>
      <Field label={t('aggregate.f.quarry')} name="quarry_location" error={m(e.quarry_location)}>
        <Input name="quarry_location" defaultValue={value?.quarry_location ?? ''} invalid={Boolean(e.quarry_location)} />
      </Field>
      <Field label={t('aggregate.f.plant')} name="plant_id" error={m(e.plant_id)}>
        <select id="plant_id" name="plant_id" defaultValue={value?.plant_id ?? ''} className={selectClass}>
          <option value="">{t('aggregate.allPlants')}</option>
          {plants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('aggregate.f.interval')} name="test_interval_days" error={m(e.test_interval_days)} hint={t('aggregate.intervalHint')}>
        <Input
          name="test_interval_days"
          inputMode="numeric"
          defaultValue={value?.test_interval_days ?? ''}
          placeholder="7"
          invalid={Boolean(e.test_interval_days)}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field label={t('aggregate.f.notes')} name="notes" error={m(e.notes)}>
          <Textarea name="notes" rows={2} defaultValue={value?.notes ?? ''} invalid={Boolean(e.notes)} />
        </Field>
      </div>
    </div>
  );
}

export function NewAggregateForm({ plants }: { plants: PlantOption[] }) {
  const [state, formAction, pending] = useActionState(createAggregateAction, initialFormState);
  const t = useT();
  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4" noValidate key={state.status === 'success' ? state.message : 'new'}>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
      <AggregateFields state={state} plants={plants} />
      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>{t('aggregate.add')}</SubmitButton>
    </form>
  );
}

export function EditAggregateForm({ value, plants }: { value: AggregateFormValue; plants: PlantOption[] }) {
  const [state, formAction, pending] = useActionState(updateAggregateAction, initialFormState);
  const [toggleState, toggleAction] = useActionState(setAggregateActiveAction, initialFormState);
  const t = useT();
  return (
    <div className="space-y-4">
      <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4" noValidate>
        {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
        <input type="hidden" name="id" value={value.id} />
        <AggregateFields value={value} state={state} plants={plants} />
        <SubmitButton pending={pending} pendingLabel={t('common.saving')}>{t('common.save')}</SubmitButton>
      </form>
      <form action={toggleAction} className="border-t border-concrete-200 pt-4">
        {toggleState.status === 'error' ? <Alert tone="error">{toggleState.message}</Alert> : null}
        <input type="hidden" name="id" value={value.id} />
        <input type="hidden" name="active" value={value.is_active ? 'false' : 'true'} />
        <SubmitButton variant="secondary" pendingLabel="…">
          {value.is_active ? t('aggregate.archive') : t('aggregate.reactivate')}
        </SubmitButton>
      </form>
    </div>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/aggregate/limits-form.tsx`

```tsx
'use client';

import {
  FINES_CATEGORIES,
  defaultSieveSet,
  finesCategoriesFor,
  gradingCategoriesFor,
  gradingSource,
  standardEnvelope,
  type FinesCategory,
  type GradingCategory,
} from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import { useActionState, useState } from 'react';

import { saveLimitsAction } from '@/app/actions/aggregate';
import { formatNumber, formatSize } from '@/components/aggregate-charts';
import { useLocale, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Button, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass, type AggregateFormValue } from './aggregate-forms';

function fraction(value: string | null): { d: number; D: number } | null {
  const m = value ? /^([0-9.]+)-([0-9.]+)$/.exec(value) : null;
  return m ? { d: Number(m[1]), D: Number(m[2]) } : null;
}

type Pair = { min: string; max: string };

/**
 * Two curves per aggregate:
 *  1. the standard reference (category chosen here, values from the standards),
 *  2. the user's own limits (supplier declaration / own specification).
 */
export function LimitsForm({ value, readOnly }: { value: AggregateFormValue; readOnly: boolean }) {
  const [state, formAction, pending] = useActionState(saveLimitsAction, initialFormState);
  const t = useT();
  const locale = useLocale();
  const fr = fraction(value.size_fraction);
  const gradingOptions = fr ? gradingCategoriesFor(fr.d, fr.D) : [];
  const finesOptions = fr ? finesCategoriesFor(fr.d) : [];
  const num = (v: number | null | undefined) => (v === null || v === undefined ? '' : formatNumber(v, locale, 2));

  const [grading, setGrading] = useState<string>(value.limits.standardGrading ?? '');
  const [fines, setFines] = useState<string>(value.limits.standardFines ?? '');
  const [own, setOwn] = useState<Record<string, Pair>>(() =>
    Object.fromEntries((value.limits.sieve ?? []).map((l) => [String(l.sizeMm), { min: num(l.minPassingPct), max: num(l.maxPassingPct) }])),
  );
  const [maxFines, setMaxFines] = useState(num(value.limits.maxFinesPct));
  const [maxMb, setMaxMb] = useState(num(value.limits.maxMbValue));

  const reference = fr && grading ? standardEnvelope(grading as GradingCategory, fr.d, fr.D) : [];
  const sizes: number[] = [
    ...new Set([...defaultSieveSet(fr?.D ?? null), ...reference.map((r) => r.sizeMm), ...Object.keys(own).map(Number)]),
  ].sort((a, b) => b - a);

  function copyStandard() {
    setOwn((prev) => {
      const next = { ...prev };
      for (const r of reference) next[String(r.sizeMm)] = { min: num(r.min), max: num(r.max) };
      return next;
    });
    if (fines) setMaxFines(num(FINES_CATEGORIES[fines as FinesCategory]));
  }

  const setPair = (size: number, key: keyof Pair, v: string) =>
    setOwn((prev) => ({ ...prev, [String(size)]: { ...(prev[String(size)] ?? { min: '', max: '' }), [key]: v } }));

  const gradingLabel = (c: GradingCategory) => {
    const src = gradingSource(c);
    return `${t(`aggregate.std.${c.replace('/', '_')}` as MessageKey)} · ${src.standard} ${src.table}`;
  };

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-6" noValidate>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
      <input type="hidden" name="id" value={value.id} />

      {/* 1. Standard reference */}
      <section className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/60 p-4">
        <div className="flex items-center gap-2">
          <span className="h-0.5 w-6 border-t-2 border-dashed border-sky-600" aria-hidden="true" />
          <h3 className="text-sm font-bold text-graphite-900">{t('aggregate.stdTitle')}</h3>
        </div>
        <p className="text-xs text-concrete-600">{t('aggregate.stdIntro')}</p>
        {!fr ? (
          <Alert tone="info">{t('aggregate.stdNeedsFraction')}</Alert>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('aggregate.stdGrading')} name="standard_grading">
                <select
                  id="standard_grading"
                  name="standard_grading"
                  value={grading}
                  onChange={(e) => setGrading(e.target.value)}
                  disabled={readOnly}
                  className={selectClass}
                >
                  <option value="">{t('aggregate.stdNone')}</option>
                  {gradingOptions.map((c) => (
                    <option key={c} value={c}>
                      {gradingLabel(c)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('aggregate.stdFines')} name="standard_fines">
                <select id="standard_fines" name="standard_fines" value={fines} onChange={(e) => setFines(e.target.value)} disabled={readOnly} className={selectClass}>
                  <option value="">{t('aggregate.stdNone')}</option>
                  {finesOptions.map((c) => (
                    <option key={c} value={c}>
                      {t('aggregate.stdFinesOption', { code: c, max: formatNumber(FINES_CATEGORIES[c], locale, 1) })}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {reference.length > 0 ? (
              <div className="overflow-hidden rounded-lg border border-sky-200 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-sky-50 text-left text-xs text-concrete-500">
                    <tr>
                      <th className="px-3 py-1.5 font-medium">{t('aggregate.sieveMm')}</th>
                      <th className="px-3 py-1.5 font-medium">{t('aggregate.passingRange')}</th>
                    </tr>
                  </thead>
                  <tbody className="tabular divide-y divide-sky-100">
                    {reference.map((r) => (
                      <tr key={r.sizeMm}>
                        <td className="px-3 py-1 font-semibold text-graphite-800">{formatSize(r.sizeMm, locale)}</td>
                        <td className="px-3 py-1 text-graphite-700">
                          %{num(r.min)} – %{num(r.max)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            <p className="text-xs text-concrete-500">{t('aggregate.stdVerify')}</p>
          </>
        )}
      </section>

      {/* 2. Own limits */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-0.5 w-6 border-t-2 border-dashed border-lime-600" aria-hidden="true" />
            <h3 className="text-sm font-bold text-graphite-900">{t('aggregate.ownTitle')}</h3>
          </div>
          {!readOnly && reference.length > 0 ? (
            <Button type="button" variant="secondary" className="h-8 px-3 text-xs" onClick={copyStandard}>
              <Icons.arrowRight width={14} height={14} className="rotate-90" />
              {t('aggregate.copyStandard')}
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-concrete-600">{t('aggregate.limitsIntro')}</p>
        <div className="overflow-hidden rounded-xl border border-concrete-200">
          <table className="w-full text-sm">
            <thead className="bg-concrete-50 text-left text-xs text-concrete-500">
              <tr>
                <th className="px-3 py-2 font-medium">{t('aggregate.sieveMm')}</th>
                <th className="px-3 py-2 font-medium">{t('aggregate.minPassing')}</th>
                <th className="px-3 py-2 font-medium">{t('aggregate.maxPassing')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-concrete-200">
              {sizes.map((size) => {
                const p = own[String(size)] ?? { min: '', max: '' };
                return (
                  <tr key={size}>
                    <td className="font-display tabular px-3 py-1.5 font-semibold text-graphite-800">
                      {formatSize(size, locale)}
                      <input type="hidden" name="limit_size" value={size} />
                    </td>
                    <td className="px-3 py-1.5">
                      <Input
                        name="limit_min"
                        id={`limit_min_${size}`}
                        aria-label={`${formatSize(size, locale)} mm ${t('aggregate.minPassing')}`}
                        inputMode="decimal"
                        value={p.min}
                        onChange={(e) => setPair(size, 'min', e.target.value)}
                        disabled={readOnly}
                        className="h-8"
                      />
                    </td>
                    <td className="px-3 py-1.5">
                      <Input
                        name="limit_max"
                        id={`limit_max_${size}`}
                        aria-label={`${formatSize(size, locale)} mm ${t('aggregate.maxPassing')}`}
                        inputMode="decimal"
                        value={p.max}
                        onChange={(e) => setPair(size, 'max', e.target.value)}
                        disabled={readOnly}
                        className="h-8"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('aggregate.f.maxFines')} name="max_fines">
            <Input name="max_fines" inputMode="decimal" value={maxFines} onChange={(e) => setMaxFines(e.target.value)} disabled={readOnly} />
          </Field>
          <Field label={t('aggregate.f.maxMb')} name="max_mb" hint={t('aggregate.mbNoStandard')}>
            <Input name="max_mb" inputMode="decimal" value={maxMb} onChange={(e) => setMaxMb(e.target.value)} disabled={readOnly} />
          </Field>
        </div>
      </section>

      {readOnly ? null : (
        <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
          {t('aggregate.saveLimits')}
        </SubmitButton>
      )}
    </form>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/aggregate/test-list.tsx`

```tsx
'use client';

import type { SieveResult } from '@betoniq/calculations';
import { formatDate, type MessageKey } from '@betoniq/shared';
import Link from 'next/link';
import { useActionState } from 'react';

import { finalizeTestAction, invalidateTestAction } from '@/app/actions/aggregate';
import { formatNumber, formatSize } from '@/components/aggregate-charts';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Badge, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

import { CheckBadge } from './sieve/sieve-form';

type Check = { conformity: ClientTest['conformity']; failures: { kind: string; sizeMm?: number }[] };

function checks(test: ClientTest): { standard: Check; own: Check } | null {
  const c = test.calc as { standard?: Check; own?: Check } | null;
  return c?.standard && c?.own ? { standard: c.standard, own: c.own } : null;
}

function LimitsLink({ test }: { test: ClientTest }) {
  const t = useT();
  return (
    <Link href={`/dashboard/aggregate/${test.aggregate_source_id}#sinirlar`} className="font-semibold text-accent-700 hover:text-accent-600">
      {t('aggregate.enterLimits')}
    </Link>
  );
}

export type ClientTest = {
  id: string;
  code: 'AGG_SIEVE' | 'AGG_METHYLENE_BLUE';
  aggregate_source_id: string;
  aggregate_name: string;
  fraction: string | null;
  tested_at: string | null;
  sample_ref: string | null;
  status: 'draft' | 'final' | 'invalidated';
  conformity: 'pending' | 'conforming' | 'nonconforming' | 'no_limits';
  invalidation_reason: string | null;
  notes: string | null;
  raw: Record<string, unknown>;
  calc: Record<string, unknown> | null;
};

export function ConformityBadge({ value }: { value: ClientTest['conformity'] }) {
  const t = useT();
  const tone = value === 'conforming' ? 'success' : value === 'nonconforming' ? 'danger' : 'neutral';
  return <Badge tone={tone}>{t(`aggregate.conformity.${value}` as MessageKey)}</Badge>;
}

export function StatusBadge({ value }: { value: ClientTest['status'] }) {
  const t = useT();
  return <Badge tone={value === 'final' ? 'accent' : 'neutral'}>{t(`aggregate.status.${value}` as MessageKey)}</Badge>;
}

function mainValue(test: ClientTest, locale: string, t: ReturnType<typeof useT>): string {
  if (!test.calc) return '—';
  if (test.code === 'AGG_METHYLENE_BLUE') return `MB ${formatNumber(test.calc.mbValue as number, locale, 2)} g/kg`;
  return `${t('aggregate.fines')} %${formatNumber(test.calc.finesPct as number, locale)}`;
}

function TestActions({ test }: { test: ClientTest }) {
  const [finState, finAction] = useActionState(finalizeTestAction, initialFormState);
  const [invState, invAction] = useActionState(invalidateTestAction, initialFormState);
  const t = useT();
  const m = useMessage();
  if (test.status === 'invalidated') return null;
  return (
    <div className="mt-4 grid gap-4 border-t border-concrete-200 pt-4 sm:grid-cols-2">
      {test.status === 'draft' ? (
        <form action={finAction} className="space-y-2">
          {finState.status === 'error' ? <Alert tone="error">{finState.message}</Alert> : null}
          <p className="text-xs text-concrete-500">{t('aggregate.finalizeHint')}</p>
          <input type="hidden" name="id" value={test.id} />
          <SubmitButton variant="dark" pendingLabel="…">
            {t('aggregate.finalize')}
          </SubmitButton>
        </form>
      ) : (
        <div className="text-xs text-concrete-500">{t('aggregate.finalLockedHint')}</div>
      )}
      <form action={invAction} className="space-y-2">
        {invState.status === 'error' && invState.message ? <Alert tone="error">{invState.message}</Alert> : null}
        <label htmlFor={`reason-${test.id}`} className="block text-xs text-concrete-500">
          {t('aggregate.invalidateHint')}
        </label>
        <div className="flex gap-2">
          <Input id={`reason-${test.id}`} name="reason" placeholder={t('fields.reason')} invalid={Boolean(invState.fieldErrors?.reason)} />
          <input type="hidden" name="id" value={test.id} />
          <SubmitButton variant="secondary" pendingLabel="…">
            {t('aggregate.invalidate')}
          </SubmitButton>
        </div>
        {invState.fieldErrors?.reason ? <p className="text-xs font-medium text-red-600">{m(invState.fieldErrors.reason)}</p> : null}
      </form>
    </div>
  );
}

function SieveDetail({ test }: { test: ClientTest }) {
  const t = useT();
  const locale = useLocale();
  const calc = test.calc as (SieveResult & { failures?: { kind: string; sizeMm?: number }[] }) | null;
  if (!calc) return null;
  const both = checks(test);
  const failures = both ? [...both.standard.failures, ...both.own.failures] : (calc.failures ?? []);
  const bad = new Set(failures.filter((f) => f.kind === 'sieve').map((f) => f.sizeMm));
  const noLimits = both ? both.standard.conformity === 'no_limits' && both.own.conformity === 'no_limits' : test.conformity === 'no_limits';
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[420px] text-sm">
        <thead className="text-left text-xs text-concrete-500">
          <tr>
            <th className="py-1.5 pr-3 font-medium">{t('aggregate.sieveMm')}</th>
            <th className="py-1.5 pr-3 font-medium">{t('aggregate.retainedG')}</th>
            <th className="py-1.5 pr-3 font-medium">{t('aggregate.retainedPct')}</th>
            <th className="py-1.5 pr-3 font-medium">{t('aggregate.passingPct')}</th>
          </tr>
        </thead>
        <tbody className="tabular divide-y divide-concrete-100">
          {calc.rows.map((r) => (
            <tr key={r.sizeMm} className={bad.has(r.sizeMm) ? 'text-red-600' : 'text-graphite-800'}>
              <td className="py-1 pr-3 font-semibold">{formatSize(r.sizeMm, locale)}</td>
              <td className="py-1 pr-3">{formatNumber(r.retainedG, locale)}</td>
              <td className="py-1 pr-3">{formatNumber(r.retainedPct, locale)}</td>
              <td className="py-1 pr-3 font-semibold">{formatNumber(r.passingPct, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-concrete-500">
        {t('aggregate.massBalance')}: %{formatNumber(calc.massBalancePct, locale, 2)}
        {calc.massBalanceWarning ? ` · ${t('aggregate.massBalanceWarning')}` : ''}
      </p>
      {noLimits ? (
        <p className="mt-2 text-xs text-concrete-600">
          {t('aggregate.noLimitsAtTest')} <LimitsLink test={test} />
        </p>
      ) : null}
    </div>
  );
}

function MbDetail({ test }: { test: ClientTest }) {
  const t = useT();
  const locale = useLocale();
  return (
    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
      <div>
        <dt className="text-xs text-concrete-500">{t('aggregate.f.sampleMass')}</dt>
        <dd className="tabular font-semibold">{formatNumber(test.raw.sample_mass_g as number, locale, 2)} g</dd>
      </div>
      <div>
        <dt className="text-xs text-concrete-500">{t('aggregate.f.dyeVolume')}</dt>
        <dd className="tabular font-semibold">{formatNumber(test.raw.dye_volume_ml as number, locale, 1)} ml</dd>
      </div>
      <div>
        <dt className="text-xs text-concrete-500">{t('aggregate.limitUsed')}</dt>
        <dd className="tabular font-semibold">
          {test.calc?.limit != null ? (
            `≤ ${formatNumber(test.calc.limit as number, locale, 2)} g/kg`
          ) : (
            <>
              {t('aggregate.noLimitShort')}
              <span className="mt-1 block text-xs font-normal">
                <LimitsLink test={test} />
              </span>
            </>
          )}
        </dd>
      </div>
    </dl>
  );
}

export function TestList({ tests, canWrite, showAggregate = true }: { tests: ClientTest[]; canWrite: boolean; showAggregate?: boolean }) {
  const t = useT();
  const locale = useLocale();
  return (
    <ul className="divide-y divide-concrete-200">
      {tests.map((test) => (
        <li key={test.id} className="py-1">
          <details className="group">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 marker:hidden hover:bg-concrete-50">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-graphite-900 text-accent-400"
              >
                {test.code === 'AGG_SIEVE' ? <Icons.sieve /> : <Icons.drop />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={test.status === 'invalidated' ? 'block font-semibold text-concrete-400 line-through' : 'block font-semibold text-graphite-900'}>
                  {mainValue(test, locale, t)}
                </span>
                <span className="block text-xs text-concrete-500">
                  {formatDate(locale, test.tested_at, 'short')}
                  {showAggregate ? ` · ${test.aggregate_name}${test.fraction ? ` ${test.fraction}` : ''}` : ''}
                  {test.sample_ref ? ` · ${test.sample_ref}` : ''}
                </span>
              </span>
              <span className="flex flex-wrap gap-2">
                {test.status === 'invalidated' ? null : checks(test) ? (
                  <>
                    <CheckBadge label={t('aggregate.legendStd')} value={checks(test)!.standard.conformity} />
                    <CheckBadge label={t('aggregate.legendOwn')} value={checks(test)!.own.conformity} />
                  </>
                ) : (
                  <ConformityBadge value={test.conformity} />
                )}
                <StatusBadge value={test.status} />
              </span>
            </summary>
            <div className="mx-2 mb-3 rounded-xl border border-concrete-200 bg-concrete-50/60 p-4">
              {test.status === 'invalidated' && test.invalidation_reason ? (
                <Alert tone="warning">
                  {t('aggregate.invalidatedReason')}: {test.invalidation_reason}
                </Alert>
              ) : null}
              {test.code === 'AGG_SIEVE' ? <SieveDetail test={test} /> : <MbDetail test={test} />}
              {test.notes ? <p className="mt-3 text-sm text-concrete-600">{test.notes}</p> : null}
              {showAggregate ? (
                <Link href={`/dashboard/aggregate/${test.aggregate_source_id}`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent-700 hover:text-accent-600">
                  {t('aggregate.openCard')} <Icons.arrowRight width={16} height={16} />
                </Link>
              ) : null}
              {canWrite ? <TestActions test={test} /> : null}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/aggregate/sieve/page.tsx`

```tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { SpecimensArt, EmptyState } from '@/components/illustrations';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { listAggregates, listTests, toAggregateOption, toClientTest } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';

import { TestList } from '../test-list';
import { SieveForm } from './sieve-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('aggregate.sieveMetaTitle') };
}

async function SieveContent({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  const [{ company, permissions }, t, { a }] = await Promise.all([requireActiveCompany(), getT(), searchParams]);
  const [aggregates, tests] = await Promise.all([
    listAggregates(company.company_id),
    listTests(company.company_id, { code: 'AGG_SIEVE', limit: 30 }),
  ]);
  if (!aggregates || !tests) return <Alert tone="error">{t('aggregate.loadError')}</Alert>;
  const canWrite = permissions.has('aggregate.write');
  const options = aggregates.filter((x) => x.is_active).map(toAggregateOption);
  const initial = options.find((o) => o.id === a)?.id ?? (options.length === 1 ? options[0]!.id : '');

  return (
    <>
      <PageBand image="/img/kupler.jpg" title={t('aggregate.sieveTitle')} description={t('aggregate.sieveIntro')} />
      {canWrite ? (
        options.length === 0 ? (
          <Card className="mb-6">
            <EmptyState
              art={<SpecimensArt />}
              title={t('aggregate.noAggregatesTitle')}
              text={t('aggregate.noAggregatesText')}
            />
            <div className="mt-4 text-center">
              <Link href="/dashboard/aggregate" className="font-semibold text-accent-700 hover:text-accent-600">
                {t('aggregate.goAddAggregate')}
              </Link>
            </div>
          </Card>
        ) : (
          <div className="mb-8">
            <SieveForm aggregates={options} initialAggregate={initial} />
          </div>
        )
      ) : (
        <div className="mb-6">
          <Alert tone="info">{t('aggregate.readOnlyInfo')}</Alert>
        </div>
      )}
      <Card>
        <CardHeader title={t('aggregate.recentSieve')} />
        {tests.length === 0 ? (
          <p className="text-sm text-concrete-500">{t('aggregate.noTestsYet')}</p>
        ) : (
          <TestList tests={tests.map(toClientTest)} canWrite={canWrite} />
        )}
      </Card>
    </>
  );
}

export default function SievePage({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <SieveContent searchParams={searchParams} />
    </Suspense>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/aggregate/sieve/sieve-form.tsx`

```tsx
'use client';

import {
  STANDARD_SIEVES_MM,
  calculateSieveAnalysis,
  combineConformity,
  defaultSieveSet,
  evaluateSieve,
  evaluateSieveStandard,
  referenceEnvelope,
  type AggregateLimits,
  type SieveResult,
} from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import Link from 'next/link';
import { useActionState, useMemo, useState } from 'react';

import { saveSieveTestAction } from '@/app/actions/aggregate';
import { GradingChart, formatNumber, formatSize } from '@/components/aggregate-charts';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { Alert, Badge, Button, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../aggregate-forms';

export type AggregateOption = { id: string; label: string; upper: number | null; lower: number | null; limits: AggregateLimits };

function sieveSetFor(a: AggregateOption | null | undefined): number[] {
  const extra = [...(a?.limits.sieve ?? []).map((l) => l.sizeMm), ...referenceEnvelope(a?.limits, a?.lower ?? null, a?.upper ?? null).map((r) => r.sizeMm)];
  return [...new Set([...defaultSieveSet(a?.upper), ...extra])].sort((x, y) => y - x);
}

const toNum = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export function SaveButtons({ pending }: { pending: boolean }) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-3">
      <Button type="submit" name="final" value="true" disabled={pending}>
        <Icons.check width={18} height={18} />
        {pending ? t('common.saving') : t('aggregate.saveFinal')}
      </Button>
      <Button type="submit" name="final" value="false" variant="secondary" disabled={pending}>
        {t('aggregate.saveDraft')}
      </Button>
    </div>
  );
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function SieveFormInner({ aggregates, initialAggregate, onSaved }: { aggregates: AggregateOption[]; initialAggregate: string; onSaved: () => void }) {
  const [state, formAction, pending] = useActionState(async (prev: Parameters<typeof saveSieveTestAction>[0], fd: FormData) => {
    const r = await saveSieveTestAction(prev, fd);
    if (r.status === 'success') onSaved();
    return r;
  }, initialFormState);
  const t = useT();
  const m = useMessage();
  const locale = useLocale();
  const e = state.fieldErrors ?? {};

  const [aggregateId, setAggregateId] = useState(initialAggregate);
  const aggregate = aggregates.find((a) => a.id === aggregateId) ?? null;
  const [sieves, setSieves] = useState<number[]>(() => sieveSetFor(aggregate));
  const [masses, setMasses] = useState<Record<string, string>>({});
  const [dry, setDry] = useState('');
  const [washed, setWashed] = useState('');
  const [pan, setPan] = useState('');

  function chooseAggregate(id: string) {
    setAggregateId(id);
    setSieves(sieveSetFor(aggregates.find((a) => a.id === id)));
  }

  const { result, problem } = useMemo((): { result: SieveResult | null; problem: string | null } => {
    const d = toNum(dry);
    const w = toNum(washed);
    if (d === null || w === null) return { result: null, problem: null };
    try {
      return {
        result: calculateSieveAnalysis({
          dryMassG: d,
          washedDryMassG: w,
          panMassG: toNum(pan) ?? 0,
          retained: sieves.map((s) => ({ sizeMm: s, massG: toNum(masses[String(s)] ?? '') ?? 0 })),
        }),
        problem: null,
      };
    } catch (error) {
      return { result: null, problem: (error as Error).message };
    }
  }, [dry, washed, pan, sieves, masses]);

  const own = result && aggregate ? evaluateSieve(result, aggregate.limits) : null;
  const standard = result && aggregate ? evaluateSieveStandard(result, aggregate.limits, aggregate.lower, aggregate.upper) : null;
  const conformity = own && standard ? { conformity: combineConformity(standard, own), failures: [...standard.failures, ...own.failures] } : null;
  const failing = new Set((conformity?.failures ?? []).flatMap((f) => (f.kind === 'sieve' ? [f.sizeMm] : [])));
  const envelope = (aggregate?.limits.sieve ?? []).map((l) => ({ sizeMm: l.sizeMm, min: l.minPassingPct ?? null, max: l.maxPassingPct ?? null }));
  const reference = referenceEnvelope(aggregate?.limits, aggregate?.lower ?? null, aggregate?.upper ?? null);
  const addable = STANDARD_SIEVES_MM.filter((s) => !sieves.includes(s));

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="grid gap-6 xl:grid-cols-5" noValidate>
      <div className="space-y-5 xl:col-span-2">
        {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        {Object.keys(e).length > 0 && !state.message ? <Alert tone="error">{t('aggregate.fixErrors')}</Alert> : null}

        <Field label={t('aggregate.f.aggregate')} name="aggregate_id" error={m(e.aggregate_id)}>
          <select id="aggregate_id" name="aggregate_id" value={aggregateId} onChange={(ev) => chooseAggregate(ev.target.value)} className={selectClass}>
            <option value="">{t('aggregate.choose')}</option>
            {aggregates.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('aggregate.f.testDate')} name="tested_on" error={m(e.tested_on)}>
            <Input name="tested_on" type="date" defaultValue={today()} max={today()} invalid={Boolean(e.tested_on)} />
          </Field>
          <Field label={t('aggregate.f.sampleRef')} name="sample_ref" error={m(e.sample_ref)}>
            <Input name="sample_ref" placeholder={t('aggregate.sampleRefPlaceholder')} invalid={Boolean(e.sample_ref)} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('aggregate.f.dryMass')} name="dry_mass_g" error={m(e.dry_mass_g)} hint="M1 · g">
            <Input name="dry_mass_g" inputMode="decimal" value={dry} onChange={(ev) => setDry(ev.target.value)} invalid={Boolean(e.dry_mass_g)} />
          </Field>
          <Field label={t('aggregate.f.washedMass')} name="washed_dry_mass_g" error={m(e.washed_dry_mass_g)} hint="M2 · g">
            <Input
              name="washed_dry_mass_g"
              inputMode="decimal"
              value={washed}
              onChange={(ev) => setWashed(ev.target.value)}
              invalid={Boolean(e.washed_dry_mass_g)}
            />
          </Field>
          <Field label={t('aggregate.f.panMass')} name="pan_mass_g" error={m(e.pan_mass_g)} hint="P · g">
            <Input name="pan_mass_g" inputMode="decimal" value={pan} onChange={(ev) => setPan(ev.target.value)} placeholder="0" invalid={Boolean(e.pan_mass_g)} />
          </Field>
        </div>

        <div>
          <div className="mb-2 flex items-end justify-between gap-3">
            <p className="text-sm font-medium text-graphite-800">{t('aggregate.retainedTitle')}</p>
            {addable.length ? (
              <select
                aria-label={t('aggregate.addSieve')}
                className="h-8 rounded-md border border-concrete-300 bg-white px-2 text-xs"
                value=""
                onChange={(ev) => {
                  const v = Number(ev.target.value);
                  if (v) setSieves((s) => [...s, v].sort((a, b) => b - a));
                }}
              >
                <option value="">+ {t('aggregate.addSieve')}</option>
                {addable.map((s) => (
                  <option key={s} value={s}>
                    {formatSize(s, locale)} mm
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          <div className="overflow-hidden rounded-xl border border-concrete-200">
            <table className="w-full text-sm">
              <thead className="bg-concrete-50 text-left text-xs text-concrete-500">
                <tr>
                  <th className="px-3 py-2 font-medium">{t('aggregate.sieveMm')}</th>
                  <th className="px-3 py-2 font-medium">{t('aggregate.retainedG')}</th>
                  <th className="px-3 py-2 text-right font-medium">{t('aggregate.passingPct')}</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {sieves.map((s) => {
                  const row = result?.rows.find((r) => r.sizeMm === s);
                  return (
                    <tr key={s} className={failing.has(s) ? 'bg-red-50' : undefined}>
                      <td className="font-display tabular px-3 py-1.5 font-semibold text-graphite-800">
                        {formatSize(s, locale)}
                        <input type="hidden" name="sieve_size" value={s} />
                      </td>
                      <td className="px-3 py-1.5">
                        <Input
                          name="sieve_mass"
                          id={`sieve_mass_${s}`}
                          aria-label={`${formatSize(s, locale)} mm ${t('aggregate.retainedG')}`}
                          inputMode="decimal"
                          value={masses[String(s)] ?? ''}
                          onChange={(ev) => setMasses((prev) => ({ ...prev, [String(s)]: ev.target.value }))}
                          placeholder="0"
                          className="h-8"
                        />
                      </td>
                      <td className={`tabular px-3 py-1.5 text-right font-semibold ${failing.has(s) ? 'text-red-600' : 'text-graphite-800'}`}>
                        {row ? formatNumber(row.passingPct, locale) : '—'}
                      </td>
                      <td className="pr-2">
                        <button
                          type="button"
                          aria-label={t('aggregate.removeSieve')}
                          className="rounded p-1 text-concrete-400 hover:bg-concrete-100 hover:text-graphite-700"
                          onClick={() => setSieves((list) => list.filter((x) => x !== s))}
                        >
                          <Icons.close width={14} height={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {e.retained ? <p className="mt-1 text-xs font-medium text-red-600">{m(e.retained)}</p> : null}
        </div>

        <Field label={t('aggregate.f.notes')} name="notes" error={m(e.notes)}>
          <Textarea name="notes" rows={2} invalid={Boolean(e.notes)} />
        </Field>
        <SaveButtons pending={pending} />
      </div>

      <div className="space-y-4 xl:col-span-3">
        <div className="rounded-2xl border border-concrete-200 bg-white p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold text-graphite-900">{t('aggregate.gradingCurve')}</p>
            {own && standard ? (
              <span className="flex flex-wrap gap-2">
                <CheckBadge label={t('aggregate.legendStd')} value={standard.conformity} />
                <CheckBadge label={t('aggregate.legendOwn')} value={own.conformity} />
              </span>
            ) : null}
          </div>
          {result ? (
            <GradingChart
              sieves={sieves}
              envelope={envelope}
              reference={reference}
              legend={{ own: t('aggregate.legendOwn'), reference: t('aggregate.legendStd'), latest: t('aggregate.legendThisTest') }}
              series={[{ id: 'now', label: '', points: result.rows, highlight: true }]}
              locale={locale}
              title={t('aggregate.gradingCurve')}
            />
          ) : (
            <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-concrete-300 text-center text-sm text-concrete-500">
              <Icons.sieve width={32} height={32} className="mb-2 text-concrete-300" />
              {problem ? t(`aggregate.calc.${problem}` as MessageKey) : t('aggregate.chartEmpty')}
            </div>
          )}
          {standard?.unchecked?.length ? (
            <p className="mt-2 text-xs text-amber-700">
              {t('aggregate.uncheckedSieves', { sieves: standard.unchecked.map((s) => formatSize(s, locale)).join(', ') })}
            </p>
          ) : null}
          {aggregate && envelope.length === 0 && reference.length === 0 ? (
            <p className="mt-3 text-xs text-concrete-500">
              {t('aggregate.noEnvelope')}{' '}
              <Link href={`/dashboard/aggregate/${aggregate.id}`} className="font-semibold text-accent-700 hover:text-accent-600">
                {t('aggregate.enterLimits')}
              </Link>
            </p>
          ) : null}
        </div>

        {result ? (
          <dl className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-concrete-200 bg-white p-4">
              <dt className="text-xs text-concrete-500">{t('aggregate.fines')}</dt>
              <dd className={`font-display tabular mt-1 text-2xl font-bold ${conformity?.failures.some((f) => f.kind === 'fines') ? 'text-red-600' : 'text-graphite-900'}`}>
                %{formatNumber(result.finesPct, locale)}
              </dd>
            </div>
            <div className="rounded-xl border border-concrete-200 bg-white p-4">
              <dt className="text-xs text-concrete-500">{t('aggregate.totalRetained')}</dt>
              <dd className="font-display tabular mt-1 text-2xl font-bold text-graphite-900">{formatNumber(result.totalRetainedG, locale)} g</dd>
            </div>
            <div className="rounded-xl border border-concrete-200 bg-white p-4">
              <dt className="text-xs text-concrete-500">{t('aggregate.massBalance')}</dt>
              <dd className={`font-display tabular mt-1 text-2xl font-bold ${result.massBalanceWarning ? 'text-amber-600' : 'text-graphite-900'}`}>
                %{formatNumber(result.massBalancePct, locale, 2)}
              </dd>
            </div>
          </dl>
        ) : null}
        {result?.massBalanceWarning ? <Alert tone="warning">{t('aggregate.massBalanceWarning')}</Alert> : null}
      </div>
    </form>
  );
}

/** "Standart: Uygun" style chip. */
export function CheckBadge({ label, value }: { label: string; value: 'conforming' | 'nonconforming' | 'no_limits' | 'pending' }) {
  const t = useT();
  const tone = value === 'conforming' ? 'success' : value === 'nonconforming' ? 'danger' : 'neutral';
  return (
    <Badge tone={tone}>
      {label}: {t(`aggregate.conformity.${value}` as MessageKey)}
    </Badge>
  );
}

/** Remounts after a successful save so the next test starts from a clean form. */
export function SieveForm({ aggregates, initialAggregate }: { aggregates: AggregateOption[]; initialAggregate: string }) {
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState(false);
  const t = useT();
  return (
    <div className="space-y-4">
      {saved ? <Alert tone="success">{t('aggregate.savedNext')}</Alert> : null}
      <SieveFormInner
        key={round}
        aggregates={aggregates}
        initialAggregate={initialAggregate}
        onSaved={() => {
          setSaved(true);
          setRound((r) => r + 1);
        }}
      />
    </div>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/aggregate/methylene-blue/page.tsx`

```tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { EmptyState, SpecimensArt } from '@/components/illustrations';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { listAggregates, listTests, toAggregateOption, toClientTest } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';

import { TestList } from '../test-list';
import { MbForm } from './mb-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('aggregate.mbMetaTitle') };
}

async function MbContent({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  const [{ company, permissions }, t, { a }] = await Promise.all([requireActiveCompany(), getT(), searchParams]);
  const [aggregates, tests] = await Promise.all([
    listAggregates(company.company_id),
    listTests(company.company_id, { code: 'AGG_METHYLENE_BLUE', limit: 30 }),
  ]);
  if (!aggregates || !tests) return <Alert tone="error">{t('aggregate.loadError')}</Alert>;
  const canWrite = permissions.has('aggregate.write');
  const options = aggregates.filter((x) => x.is_active).map(toAggregateOption);
  const initial = options.find((o) => o.id === a)?.id ?? (options.length === 1 ? options[0]!.id : '');

  return (
    <>
      <PageBand image="/img/lab-sicaklik.jpg" title={t('aggregate.mbTitle')} description={t('aggregate.mbIntro')} />
      {canWrite ? (
        options.length === 0 ? (
          <Card className="mb-6">
            <EmptyState art={<SpecimensArt />} title={t('aggregate.noAggregatesTitle')} text={t('aggregate.noAggregatesText')} />
            <div className="mt-4 text-center">
              <Link href="/dashboard/aggregate" className="font-semibold text-accent-700 hover:text-accent-600">
                {t('aggregate.goAddAggregate')}
              </Link>
            </div>
          </Card>
        ) : (
          <div className="mb-8">
            <MbForm aggregates={options} initialAggregate={initial} />
          </div>
        )
      ) : (
        <div className="mb-6">
          <Alert tone="info">{t('aggregate.readOnlyInfo')}</Alert>
        </div>
      )}
      <Card>
        <CardHeader title={t('aggregate.recentMb')} />
        {tests.length === 0 ? (
          <p className="text-sm text-concrete-500">{t('aggregate.noTestsYet')}</p>
        ) : (
          <TestList tests={tests.map(toClientTest)} canWrite={canWrite} />
        )}
      </Card>
    </>
  );
}

export default function MethyleneBluePage({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <MbContent searchParams={searchParams} />
    </Suspense>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/aggregate/methylene-blue/mb-form.tsx`

```tsx
'use client';

import { calculateMethyleneBlue, evaluateMethyleneBlue } from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import Link from 'next/link';
import { useActionState, useMemo, useState } from 'react';

import { saveMethyleneBlueTestAction } from '@/app/actions/aggregate';
import { formatNumber } from '@/components/aggregate-charts';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { Alert, Badge, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../aggregate-forms';
import { SaveButtons, today, type AggregateOption } from '../sieve/sieve-form';

const toNum = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

function MbFormInner({ aggregates, initialAggregate, onSaved }: { aggregates: AggregateOption[]; initialAggregate: string; onSaved: () => void }) {
  const [state, formAction, pending] = useActionState(async (prev: Parameters<typeof saveMethyleneBlueTestAction>[0], fd: FormData) => {
    const r = await saveMethyleneBlueTestAction(prev, fd);
    if (r.status === 'success') onSaved();
    return r;
  }, initialFormState);
  const t = useT();
  const m = useMessage();
  const locale = useLocale();
  const e = state.fieldErrors ?? {};
  const [aggregateId, setAggregateId] = useState(initialAggregate);
  const [mass, setMass] = useState('');
  const [volume, setVolume] = useState('');
  const aggregate = aggregates.find((a) => a.id === aggregateId) ?? null;

  const result = useMemo(() => {
    const m1 = toNum(mass);
    const v1 = toNum(volume);
    if (m1 === null || v1 === null) return null;
    try {
      return calculateMethyleneBlue({ sampleMassG: m1, dyeVolumeMl: v1 });
    } catch {
      return null;
    }
  }, [mass, volume]);
  const conformity = result && aggregate ? evaluateMethyleneBlue(result.mbValue, aggregate.limits) : null;
  const limit = aggregate?.limits.maxMbValue ?? null;

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="grid gap-6 lg:grid-cols-2" noValidate>
      <div className="space-y-5">
        {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <Field label={t('aggregate.f.aggregate')} name="aggregate_id" error={m(e.aggregate_id)}>
          <select id="aggregate_id" name="aggregate_id" value={aggregateId} onChange={(ev) => setAggregateId(ev.target.value)} className={selectClass}>
            <option value="">{t('aggregate.choose')}</option>
            {aggregates.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('aggregate.f.testDate')} name="tested_on" error={m(e.tested_on)}>
            <Input name="tested_on" type="date" defaultValue={today()} max={today()} invalid={Boolean(e.tested_on)} />
          </Field>
          <Field label={t('aggregate.f.sampleRef')} name="sample_ref" error={m(e.sample_ref)}>
            <Input name="sample_ref" placeholder={t('aggregate.sampleRefPlaceholder')} invalid={Boolean(e.sample_ref)} />
          </Field>
          <Field label={t('aggregate.f.sampleMass')} name="sample_mass_g" error={m(e.sample_mass_g)} hint={t('aggregate.sampleMassHint')}>
            <Input name="sample_mass_g" inputMode="decimal" value={mass} onChange={(ev) => setMass(ev.target.value)} invalid={Boolean(e.sample_mass_g)} />
          </Field>
          <Field label={t('aggregate.f.dyeVolume')} name="dye_volume_ml" error={m(e.dye_volume_ml)} hint={t('aggregate.dyeVolumeHint')}>
            <Input name="dye_volume_ml" inputMode="decimal" value={volume} onChange={(ev) => setVolume(ev.target.value)} invalid={Boolean(e.dye_volume_ml)} />
          </Field>
        </div>
        <Field label={t('aggregate.f.notes')} name="notes" error={m(e.notes)}>
          <Textarea name="notes" rows={2} invalid={Boolean(e.notes)} />
        </Field>
        <SaveButtons pending={pending} />
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-graphite-950 p-6 text-white">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm text-concrete-300">
            <Icons.drop className="text-accent-400" /> {t('aggregate.mbValue')}
          </p>
          {conformity ? (
            <Badge tone={conformity.conformity === 'conforming' ? 'success' : conformity.conformity === 'nonconforming' ? 'danger' : 'neutral'}>
              {t(`aggregate.conformity.${conformity.conformity}` as MessageKey)}
            </Badge>
          ) : null}
        </div>
        <p className="font-display tabular text-6xl font-bold">
          {result ? formatNumber(result.mbValue, locale, 2) : '—'}
          <span className="ml-2 text-xl font-medium text-concrete-300">g/kg</span>
        </p>
        <div className="text-sm text-concrete-300">
          {aggregate ? (
            limit !== null ? (
              t('aggregate.limitIs', { limit: formatNumber(limit, locale, 2) })
            ) : (
              <>
                {t('aggregate.noMbLimit')}{' '}
                <Link href={`/dashboard/aggregate/${aggregate.id}`} className="font-semibold text-accent-400 hover:text-accent-300">
                  {t('aggregate.enterLimits')}
                </Link>
              </>
            )
          ) : (
            t('aggregate.chooseFirst')
          )}
        </div>
        <p className="border-t border-white/10 pt-3 text-xs text-concrete-400">{t('aggregate.mbFormula')}</p>
      </div>
    </form>
  );
}

export function MbForm({ aggregates, initialAggregate }: { aggregates: AggregateOption[]; initialAggregate: string }) {
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState(false);
  const t = useT();
  return (
    <div className="space-y-4">
      {saved ? <Alert tone="success">{t('aggregate.savedNext')}</Alert> : null}
      <MbFormInner
        key={round}
        aggregates={aggregates}
        initialAggregate={initialAggregate}
        onSaved={() => {
          setSaved(true);
          setRound((r) => r + 1);
        }}
      />
    </div>
  );
}
```

### `apps/admin/src/components/aggregate-charts.tsx`

```tsx
import { cx } from './ui';

/** "0.063" -> "0,063" in Turkish, "0.063" in English. */
export function formatSize(sizeMm: number, locale: string): string {
  return sizeMm.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR', { maximumFractionDigits: 3 });
}

export function formatNumber(value: number | null | undefined, locale: string, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export type GradingSeries = { id: string; label: string; points: { sizeMm: number; passingPct: number }[]; highlight?: boolean };
export type EnvelopePoint = { sizeMm: number; min: number | null; max: number | null };

const W = 640;
const H = 300;
const PAD = { left: 44, right: 16, top: 16, bottom: 40 };

/**
 * Grading curve: logarithmic sieve axis, % passing 0-100, the user's limit
 * envelope as a band and each test as a line (the highlighted one on top).
 */
export function GradingChart({
  sieves,
  series,
  envelope,
  reference = [],
  legend,
  locale,
  title,
  className,
}: {
  sieves: number[];
  series: GradingSeries[];
  /** The user's own limits (green band). */
  envelope: EnvelopePoint[];
  /** Standard reference limits (blue band). */
  reference?: EnvelopePoint[];
  legend?: { own: string; reference: string; latest: string; earlier?: string };
  locale: string;
  title: string;
  className?: string;
}) {
  const sizes = [...new Set([...sieves, ...envelope.map((e) => e.sizeMm), ...reference.map((e) => e.sizeMm)])].filter((s) => s > 0).sort((a, b) => a - b);
  if (sizes.length < 2) return null;
  const lo = Math.log10(sizes[0]!);
  const hi = Math.log10(sizes[sizes.length - 1]!);
  const x = (s: number) => PAD.left + ((Math.log10(s) - lo) / (hi - lo || 1)) * (W - PAD.left - PAD.right);
  const y = (p: number) => PAD.top + (1 - p / 100) * (H - PAD.top - PAD.bottom);

  const line = (pts: { sizeMm: number; v: number }[]) =>
    pts
      .sort((a, b) => a.sizeMm - b.sizeMm)
      .map((p, i) => `${i ? 'L' : 'M'} ${x(p.sizeMm)},${y(p.v)}`)
      .join(' ');
  const shape = (rows: EnvelopePoint[]) => {
    const env = rows.filter((e) => e.min !== null || e.max !== null).sort((a, b) => a.sizeMm - b.sizeMm);
    const band = env.filter((e) => e.min !== null && e.max !== null);
    return {
      env,
      band:
        band.length >= 2
          ? `M ${band.map((e) => `${x(e.sizeMm)},${y(e.max!)}`).join(' L ')} L ${[...band]
              .reverse()
              .map((e) => `${x(e.sizeMm)},${y(e.min!)}`)
              .join(' L ')} Z`
          : null,
      min: line(env.filter((e) => e.min !== null).map((e) => ({ sizeMm: e.sizeMm, v: e.min! }))),
      max: line(env.filter((e) => e.max !== null).map((e) => ({ sizeMm: e.sizeMm, v: e.max! }))),
    };
  };
  const ownShape = shape(envelope);
  const refShape = shape(reference);
  const env = [...ownShape.env, ...refShape.env];
  const ordered = [...series].sort((a, b) => Number(Boolean(a.highlight)) - Number(Boolean(b.highlight)));

  return (
    <figure className={cx('w-full', className)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="h-auto w-full">
        {[0, 20, 40, 60, 80, 100].map((p) => (
          <g key={p}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(p)} y2={y(p)} className="stroke-concrete-200" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(p) + 4} textAnchor="end" className="fill-concrete-500 text-[11px]">
              {p}
            </text>
          </g>
        ))}
        {sizes.map((s) => (
          <g key={s}>
            <line x1={x(s)} x2={x(s)} y1={PAD.top} y2={H - PAD.bottom} className="stroke-concrete-200" strokeWidth={1} strokeDasharray="2 3" />
            <text x={x(s)} y={H - PAD.bottom + 16} textAnchor="middle" className="fill-concrete-500 text-[10px]">
              {formatSize(s, locale)}
            </text>
          </g>
        ))}
        <text x={(W + PAD.left) / 2} y={H - 4} textAnchor="middle" className="fill-concrete-400 text-[10px]">
          mm
        </text>
        <text x={12} y={PAD.top + 4} className="fill-concrete-400 text-[10px]">
          %
        </text>

        {refShape.band ? <path d={refShape.band} className="fill-sky-400/15" /> : null}
        {refShape.min ? <path d={refShape.min} fill="none" className="stroke-sky-600" strokeWidth={1.5} strokeDasharray="2 3" /> : null}
        {refShape.max ? <path d={refShape.max} fill="none" className="stroke-sky-600" strokeWidth={1.5} strokeDasharray="2 3" /> : null}
        {ownShape.band ? <path d={ownShape.band} className="fill-lime-400/20" /> : null}
        {ownShape.min ? <path d={ownShape.min} fill="none" className="stroke-lime-600" strokeWidth={1.5} strokeDasharray="6 4" /> : null}
        {ownShape.max ? <path d={ownShape.max} fill="none" className="stroke-lime-600" strokeWidth={1.5} strokeDasharray="6 4" /> : null}

        {ordered.map((s) => {
          const d = line(s.points.map((p) => ({ sizeMm: p.sizeMm, v: p.passingPct })));
          return (
            <g key={s.id}>
              <path
                d={d}
                fill="none"
                className={s.highlight ? 'stroke-accent-500' : 'stroke-graphite-400/50'}
                strokeWidth={s.highlight ? 2.5 : 1.5}
                strokeLinejoin="round"
              />
              {s.highlight
                ? s.points.map((p) => {
                    const out = env.some(
                      (e) => e.sizeMm === p.sizeMm && ((e.min !== null && p.passingPct < e.min) || (e.max !== null && p.passingPct > e.max)),
                    );
                    return (
                      <circle
                        key={p.sizeMm}
                        cx={x(p.sizeMm)}
                        cy={y(p.passingPct)}
                        r={out ? 5 : 3.5}
                        className={out ? 'fill-red-500 stroke-white' : 'fill-accent-500 stroke-white'}
                        strokeWidth={1.5}
                      >
                        <title>{`${formatSize(p.sizeMm, locale)} mm: %${formatNumber(p.passingPct, locale)}`}</title>
                      </circle>
                    );
                  })
                : null}
            </g>
          );
        })}
      </svg>
      {legend ? (
        <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-concrete-600">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-5 rounded bg-accent-500" aria-hidden="true" /> {legend.latest}
          </span>
          {legend.earlier && series.length > 1 ? (
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-5 rounded bg-graphite-400/50" aria-hidden="true" /> {legend.earlier}
            </span>
          ) : null}
          {refShape.env.length ? (
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 rounded-sm border border-dashed border-sky-600 bg-sky-400/15" aria-hidden="true" /> {legend.reference}
            </span>
          ) : null}
          {ownShape.env.length ? (
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 rounded-sm border border-dashed border-lime-600 bg-lime-400/20" aria-hidden="true" /> {legend.own}
            </span>
          ) : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

export type TrendPoint = { id: string; label: string; value: number; bad?: boolean };

/** Simple value-over-time chart with the user's upper limit as a dashed line. */
export function TrendChart({
  points,
  limit,
  unit,
  locale,
  title,
}: {
  points: TrendPoint[];
  limit: number | null;
  unit: string;
  locale: string;
  title: string;
}) {
  if (points.length === 0) return null;
  const top = Math.max(...points.map((p) => p.value), limit ?? 0) * 1.25 || 1;
  const x = (i: number) => PAD.left + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - v / top) * (H - PAD.top - PAD.bottom);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="h-auto w-full">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className="stroke-concrete-200" />
            <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" className="fill-concrete-500 text-[11px]">
              {formatNumber(v, locale, 1)}
            </text>
          </g>
        ))}
        <text x={12} y={PAD.top + 4} className="fill-concrete-400 text-[10px]">
          {unit}
        </text>
        {limit !== null ? (
          <line x1={PAD.left} x2={W - PAD.right} y1={y(limit)} y2={y(limit)} className="stroke-red-500" strokeWidth={1.5} strokeDasharray="6 4" />
        ) : null}
        <path
          d={points.map((p, i) => `${i ? 'L' : 'M'} ${x(i)},${y(p.value)}`).join(' ')}
          fill="none"
          className="stroke-accent-500"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        {points.map((p, i) => (
          <g key={p.id}>
            <circle cx={x(i)} cy={y(p.value)} r={p.bad ? 5 : 4} className={p.bad ? 'fill-red-500 stroke-white' : 'fill-accent-500 stroke-white'} strokeWidth={1.5}>
              <title>{`${p.label}: ${formatNumber(p.value, locale, 2)} ${unit}`}</title>
            </circle>
            {points.length <= 12 || i % Math.ceil(points.length / 12) === 0 ? (
              <text x={x(i)} y={H - PAD.bottom + 16} textAnchor="middle" className="fill-concrete-500 text-[10px]">
                {p.label}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
    </figure>
  );
}
```

---

## 8. Web: Uygunluk ve dayanım analizi

### `apps/admin/src/app/(dashboard)/dashboard/conformity/page.tsx`

```tsx
import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { volumes } from '@/lib/conformity';
import { getLocale, getT } from '@/lib/i18n';
import { listForConformityAll } from '@/lib/samples';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('conformity.title') };
}

async function ConformityContent() {
  const [{ company }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const all = await listForConformityAll(company.company_id);
  if (!all) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const list = volumes(all.rows);
  const decided = list.filter((v) => v.group && v.group.conformity !== 'no_data');
  const bad = decided.filter((v) => v.group!.conformity === 'nonconforming').length;

  return (
    <>
      <PageBand
        image="/img/mikser-oluk.jpg"
        imagePosition="object-[35%_center]"
        title={t('conformity.title')}
        description={t('conformity.intro')}
        stats={[
          { label: t('conformity.statDecided'), value: decided.length },
          { label: t('conformity.statBad'), value: bad },
          { label: t('conformity.statWaiting'), value: list.length - decided.length },
        ]}
      />
      {all.truncated ? <Alert tone="warning">{t('samples.truncated')}</Alert> : null}
      <Card>
        <CardHeader title={t('conformity.listTitle')} description={t('conformity.listIntro')} />
        {list.length === 0 ? (
          <p className="text-sm text-concrete-500">{t('conformity.empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="text-left text-xs text-concrete-500">
                <tr className="border-b border-concrete-200">
                  <th className="py-2 pr-3 font-medium">{t('conformity.day')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.site')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.concreteClass')}</th>
                  <th className="py-2 pr-3 font-medium">{t('conformity.samples')}</th>
                  <th className="py-2 pr-3 font-medium">{t('conformity.n')}</th>
                  <th className="py-2 pr-3 font-medium">{t('conformity.fcm')}</th>
                  <th className="py-2 pr-3 font-medium">{t('conformity.lowest')}</th>
                  <th className="py-2 pr-3 font-medium">{t('conformity.decision')}</th>
                </tr>
              </thead>
              <tbody className="tabular divide-y divide-concrete-100">
                {list.map((v) => {
                  const g = v.group;
                  const waiting = v.samples.filter((s) => s.waiting).length;
                  return (
                    <tr key={v.key} className="align-top">
                      <td className="py-2.5 pr-3 text-graphite-700">{formatDate(locale, `${v.day}T12:00:00Z`, 'short')}</td>
                      <td className="py-2.5 pr-3 text-graphite-900">
                        {v.site ?? '—'}
                        {v.customer ? <span className="block text-xs text-concrete-500">{v.customer}</span> : null}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-graphite-900">
                        {v.concreteClass}
                        {v.fck !== null ? <span className="block text-xs font-normal text-concrete-500">fck {v.fck} MPa</span> : null}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="flex flex-col gap-0.5">
                          {v.samples.map((s) => (
                            <Link key={s.id} href={`/dashboard/samples/${s.id}`} className="text-accent-700 hover:text-accent-600">
                              {s.no}
                              {s.result28?.fci != null ? (
                                <span className={s.result28.valid ? 'text-graphite-700' : 'text-red-600'}>
                                  {' '}
                                  · {formatNumber(s.result28.fci, locale, 1)}
                                  {s.result28.valid ? '' : ` (${t('samples.invalidShort')})`}
                                </span>
                              ) : null}
                            </Link>
                          ))}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">{g?.n ?? 0}</td>
                      <td className="py-2.5 pr-3 font-semibold">
                        {g?.fcm != null ? formatNumber(g.fcm, locale, 1) : '—'}
                        {g?.meanCriterion ? (
                          <span className={`block text-xs ${g.meanCriterion.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                            ≥ {formatNumber(g.meanCriterion.required, locale, 1)}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-3">
                        {g?.minCriterion ? formatNumber(g.minCriterion.lowest, locale, 1) : '—'}
                        {g?.minCriterion ? (
                          <span className={`block text-xs ${g.minCriterion.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                            ≥ {formatNumber(g.minCriterion.required, locale, 1)}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-3">
                        {g && g.conformity !== 'no_data' ? (
                          <Badge tone={g.conformity === 'conforming' ? 'success' : 'danger'}>{t(`samples.conf.${g.conformity}` as MessageKey)}</Badge>
                        ) : (
                          <Badge tone="neutral">{t('samples.conf.no_data')}</Badge>
                        )}
                        {waiting > 0 && g && g.conformity !== 'no_data' ? (
                          <span className="mt-1 block text-[11px] text-amber-700">{t('conformity.morePending', { count: waiting })}</span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-xs text-concrete-500">{t('samples.volumeNote')}</p>
      </Card>
    </>
  );
}

export default function ConformityPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <ConformityContent />
    </Suspense>
  );
}
```

### `apps/admin/src/app/(dashboard)/dashboard/strength/page.tsx`

```tsx
import { meanStrength } from '@betoniq/calculations';
import { formatDate } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { StrengthChart, type StrengthDot } from '@/components/strength-chart';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { learnRatios, predictions, strengthPoints } from '@/lib/insights';
import { listForConformityAll } from '@/lib/samples';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('strength.title') };
}

function sd(values: number[]): number | null {
  if (values.length < 2) return null;
  const m = values.reduce((s, x) => s + x, 0) / values.length;
  return Math.sqrt(values.reduce((s, x) => s + (x - m) ** 2, 0) / (values.length - 1));
}

async function StrengthContent({ searchParams }: { searchParams: Promise<{ cls?: string }> }) {
  const [{ company }, t, locale, sp] = await Promise.all([requireActiveCompany(), getT(), getLocale(), searchParams]);
  const all = await listForConformityAll(company.company_id, 365);
  if (!all) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const points = strengthPoints(all.rows);
  const classes = [...new Set(points.map((p) => p.concreteClass))].sort((a, b) => Number(a.slice(1).split('/')[0]) - Number(b.slice(1).split('/')[0]));
  const cls = sp.cls && classes.includes(sp.cls) ? sp.cls : (classes[0] ?? null);
  const { company: companyRatio, byClass } = learnRatios(points);
  const preds = predictions(points);
  const mine = points.filter((p) => p.concreteClass === cls);
  const fck = mine[0]?.fck ?? null;
  const valid28 = mine.filter((p) => p.valid28 && p.r28 !== null).map((p) => p.r28!);
  const last15 = valid28.slice(-15);
  const ratio = cls ? (byClass.get(cls) ?? companyRatio) : companyRatio;

  const dots: StrengthDot[] = [
    ...mine.filter((p) => p.r28 !== null).map((p) => ({
      id: p.id,
      day: p.day,
      value: p.r28!,
      kind: 'r28' as const,
      bad: !p.valid28 || (fck !== null && p.r28! < fck),
      label: `${p.no} · 28 g: ${formatNumber(p.r28!, locale, 1)} MPa`,
    })),
    ...mine.filter((p) => p.r7 !== null).map((p) => ({ id: p.id, day: p.day, value: p.r7!, kind: 'r7' as const, label: `${p.no} · 7 g: ${formatNumber(p.r7!, locale, 1)} MPa` })),
    ...preds
      .filter((p) => p.concreteClass === cls)
      .map((p) => ({
        id: p.id,
        day: p.day,
        value: p.prediction.predicted,
        kind: 'pred' as const,
        bad: p.prediction.risk === 'high',
        label: `${p.no} · ${t('strength.predicted')}: ${formatNumber(p.prediction.predicted, locale, 1)} MPa`,
      })),
  ];

  return (
    <>
      <PageBand image="/img/kupler.jpg" imagePosition="object-[70%_60%]" title={t('strength.title')} description={t('strength.intro')} />

      {classes.length === 0 ? (
        <Card>
          <p className="text-sm text-concrete-500">{t('strength.empty')}</p>
        </Card>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap gap-2">
            {classes.map((c) => (
              <Link
                key={c}
                href={`/dashboard/strength?cls=${encodeURIComponent(c)}`}
                className={`rounded-full px-3 py-1 text-sm font-semibold ${c === cls ? 'bg-graphite-900 text-white' : 'border border-concrete-300 bg-white text-graphite-700 hover:bg-concrete-100'}`}
              >
                {c}
              </Link>
            ))}
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader title={t('strength.chartTitle', { cls: cls ?? '' })} description={t('strength.chartIntro')} />
              {dots.length === 0 ? <p className="text-sm text-concrete-500">{t('strength.empty')}</p> : null}
              <StrengthChart
                dots={dots}
                fck={fck}
                locale={locale}
                title={t('strength.chartTitle', { cls: cls ?? '' })}
                legend={{ r28: t('strength.legend28'), r7: t('strength.legend7'), pred: t('strength.legendPred'), fck: t('strength.legendFck', { fck: fck ?? '—' }) }}
              />
            </Card>
            <Card>
              <CardHeader title={t('strength.statsTitle')} />
              <dl className="space-y-3 text-sm">
                {(
                  [
                    [t('strength.n28'), String(valid28.length)],
                    [t('strength.mean28'), valid28.length ? `${formatNumber(meanStrength(valid28), locale, 1)} MPa` : '—'],
                    [t('strength.min28'), valid28.length ? `${formatNumber(Math.min(...valid28), locale, 1)} MPa` : '—'],
                    [t('strength.sd15'), sd(last15) !== null ? `${formatNumber(sd(last15)!, locale, 2)} MPa (n=${last15.length})` : '—'],
                    [
                      t('strength.ratio'),
                      ratio ? `${formatNumber(ratio.mean * 100, locale, 0)} % (n=${ratio.n}${cls && byClass.has(cls) ? '' : `, ${t('strength.companyWide')}`})` : t('strength.notEnough'),
                    ],
                  ] as [string, string][]
                ).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-concrete-100 pb-2 last:border-0">
                    <dt className="text-concrete-500">{k}</dt>
                    <dd className="text-right font-semibold text-graphite-900">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-xs text-concrete-500">{t('strength.statsNote')}</p>
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader title={t('strength.predTitle')} description={t('strength.predIntro')} />
            {preds.length === 0 ? (
              <p className="text-sm text-concrete-500">{companyRatio ? t('strength.noPred') : t('strength.notEnoughLong')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="text-left text-xs text-concrete-500">
                    <tr className="border-b border-concrete-200">
                      <th className="py-2 pr-3 font-medium">{t('samples.f.sampleNo')}</th>
                      <th className="py-2 pr-3 font-medium">{t('samples.f.sampledAt')}</th>
                      <th className="py-2 pr-3 font-medium">{t('samples.f.concreteClass')}</th>
                      <th className="py-2 pr-3 font-medium">{t('strength.r7')}</th>
                      <th className="py-2 pr-3 font-medium">{t('strength.predicted')}</th>
                      <th className="py-2 pr-3 font-medium">{t('strength.cautious')}</th>
                      <th className="py-2 pr-3 font-medium">{t('strength.risk')}</th>
                    </tr>
                  </thead>
                  <tbody className="tabular divide-y divide-concrete-100">
                    {preds.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 pr-3">
                          <Link href={`/dashboard/samples/${p.id}`} className="font-semibold text-accent-700 hover:text-accent-600">
                            {p.no}
                          </Link>
                        </td>
                        <td className="py-2 pr-3">{formatDate(locale, `${p.day}T12:00:00Z`, 'short')}</td>
                        <td className="py-2 pr-3">{p.concreteClass}</td>
                        <td className="py-2 pr-3">{formatNumber(p.r7 ?? 0, locale, 1)}</td>
                        <td className="py-2 pr-3 font-semibold">{formatNumber(p.prediction.predicted, locale, 1)}</td>
                        <td className="py-2 pr-3">{formatNumber(p.prediction.low, locale, 1)}</td>
                        <td className="py-2 pr-3">
                          <Badge tone={p.prediction.risk === 'high' ? 'danger' : p.prediction.risk === 'watch' ? 'warning' : 'success'}>
                            {t(`strength.riskLevel.${p.prediction.risk}`)}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-xs text-concrete-500">{t('strength.predNote')}</p>
          </Card>
        </>
      )}
    </>
  );
}

export default function StrengthPage({ searchParams }: { searchParams: Promise<{ cls?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <StrengthContent searchParams={searchParams} />
    </Suspense>
  );
}
```

### `apps/admin/src/components/strength-chart.tsx`

```tsx
import { formatNumber } from './aggregate-charts';

export type StrengthDot = { id: string; day: string; value: number; kind: 'r28' | 'r7' | 'pred'; bad?: boolean; label: string };

const W = 720;
const H = 300;
const P = { l: 44, r: 16, t: 16, b: 36 };

/**
 * 28-day set results over time for one concrete class, with the characteristic
 * strength (fck) and the fck + 4 reference line, 7-day results and predictions.
 */
export function StrengthChart({ dots, fck, locale, title, legend }: { dots: StrengthDot[]; fck: number | null; locale: string; title: string; legend: { r28: string; r7: string; pred: string; fck: string } }) {
  if (dots.length === 0) return null;
  const days = dots.map((d) => Date.parse(`${d.day}T12:00:00Z`));
  let lo = Math.min(...days);
  let hi = Math.max(...days);
  if (hi - lo < 7 * 86_400_000) {
    lo -= 3 * 86_400_000;
    hi += 3 * 86_400_000;
  }
  const values = [...dots.map((d) => d.value), ...(fck !== null ? [fck, fck + 4] : [])];
  const vMin = Math.max(0, Math.floor((Math.min(...values) - 5) / 5) * 5);
  const vMax = Math.ceil((Math.max(...values) + 5) / 5) * 5;
  const x = (iso: string) => P.l + ((Date.parse(`${iso}T12:00:00Z`) - lo) / (hi - lo || 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (v - vMin) / (vMax - vMin || 1)) * (H - P.t - P.b);
  const ticks = Array.from({ length: 5 }, (_, i) => vMin + ((vMax - vMin) * i) / 4);
  const r28 = dots.filter((d) => d.kind === 'r28').sort((a, b) => a.day.localeCompare(b.day));
  const dateTicks = Array.from({ length: 5 }, (_, i) => new Date(lo + ((hi - lo) * i) / 4).toISOString().slice(0, 10));

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="h-auto w-full">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} className="stroke-concrete-200" />
            <text x={P.l - 8} y={y(v) + 4} textAnchor="end" className="fill-concrete-500 text-[11px]">
              {formatNumber(v, locale, 0)}
            </text>
          </g>
        ))}
        {dateTicks.map((d) => (
          <text key={d} x={x(d)} y={H - 12} textAnchor="middle" className="fill-concrete-500 text-[10px]">
            {new Date(`${d}T12:00:00Z`).toLocaleDateString(locale === 'en' ? 'en-GB' : 'tr-TR', { day: '2-digit', month: '2-digit' })}
          </text>
        ))}
        <text x={10} y={P.t + 4} className="fill-concrete-400 text-[10px]">
          MPa
        </text>
        {fck !== null ? (
          <>
            <line x1={P.l} x2={W - P.r} y1={y(fck)} y2={y(fck)} className="stroke-red-500" strokeWidth={1.5} strokeDasharray="6 4" />
            <line x1={P.l} x2={W - P.r} y1={y(fck + 4)} y2={y(fck + 4)} className="stroke-amber-500" strokeWidth={1} strokeDasharray="2 4" />
          </>
        ) : null}
        {r28.length > 1 ? (
          <path d={r28.map((d, i) => `${i ? 'L' : 'M'} ${x(d.day)},${y(d.value)}`).join(' ')} fill="none" className="stroke-accent-500/40" strokeWidth={1.5} />
        ) : null}
        {dots.map((d) => (
          <g key={`${d.kind}-${d.id}`}>
            {d.kind === 'pred' ? (
              <circle cx={x(d.day)} cy={y(d.value)} r={5} fill="none" className={d.bad ? 'stroke-red-500' : 'stroke-accent-600'} strokeWidth={2} strokeDasharray="2 2">
                <title>{d.label}</title>
              </circle>
            ) : (
              <circle
                cx={x(d.day)}
                cy={y(d.value)}
                r={d.kind === 'r28' ? 4.5 : 3}
                className={d.kind === 'r7' ? 'fill-concrete-400' : d.bad ? 'fill-red-500 stroke-white' : 'fill-accent-500 stroke-white'}
                strokeWidth={1.5}
              >
                <title>{d.label}</title>
              </circle>
            )}
          </g>
        ))}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-concrete-600">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-accent-500" /> {legend.r28}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-concrete-400" /> {legend.r7}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-accent-600" /> {legend.pred}
        </span>
        {fck !== null ? (
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-5 border-t-2 border-dashed border-red-500" /> {legend.fck}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
```

---

## 9. Mobil: Numune al ve Kırım

### `apps/mobile/src/app/(app)/(tabs)/sample.tsx`

```tsx
import { roundSlump } from '@betoniq/calculations';
import { colors, fonts, fontSize, spacing, friendlyError } from '@betoniq/shared';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Muted, Notice, Screen, TextField, Title } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

const CLASSES = ['C20/25', 'C25/30', 'C30/37', 'C35/45', 'C40/50', 'C45/55', 'C50/60'];
const SLUMP = ['S1', 'S2', 'S3', 'S4', 'S5'];

const num = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const isTime = (v: string) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

function Chips({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <View style={styles.chips}>
      {options.map((o) => (
        <Pressable
          key={o}
          accessibilityRole="button"
          accessibilityState={{ selected: value === o }}
          onPress={() => onChange(value === o ? '' : o)}
          style={[styles.chip, value === o && styles.chipOn]}
        >
          <Text style={[styles.chipText, value === o && styles.chipTextOn]}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

type Recent = { id: string; sample_no: string; concrete_class: string | null; site_name: string | null; sampled_at: string };

/** "Numune al": the site technician registers a sample with fresh concrete readings. */
export default function SampleScreen() {
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const empty = { plate: '', dep: '', arr: '', site: '', customer: '', note: '', element: '', slump: '', ctemp: '', atemp: '', air: '', n7: '3', n28: '3' };
  const [f, setF] = useState(empty);
  const [cls, setCls] = useState('C30/37');
  const [slumpClass, setSlumpClass] = useState('S4');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const set = (k: keyof typeof empty) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const fetchRecent = useCallback(async (): Promise<Recent[]> => {
    if (!activeCompany) return [];
    const { data } = await requireSupabase()
      .from('samples')
      .select('id, sample_no, concrete_class, site_name, sampled_at')
      .eq('company_id', activeCompany.company_id)
      .is('deleted_at', null)
      .order('sampled_at', { ascending: false })
      .limit(5);
    return (data ?? []) as Recent[];
  }, [activeCompany]);

  useEffect(() => {
    let alive = true;
    fetchRecent().then((r) => {
      if (alive) setRecent(r);
    });
    return () => {
      alive = false;
    };
  }, [fetchRecent]);

  if (!permissions.has('samples.write')) {
    return (
      <Screen>
        <Title>{t('mobile.sampleTab')}</Title>
        <Notice tone="info">{t('samples.writerRequired')}</Notice>
      </Screen>
    );
  }

  async function save() {
    setMsg(null);
    if (!isTime(f.dep) || !isTime(f.arr)) return setMsg({ tone: 'error', text: t('samples.v.time') });
    const n7 = Number(f.n7 || 0);
    const n28 = Number(f.n28 || 0);
    const plan = [
      ...(n7 > 0 ? [{ count: Math.min(12, n7), type: 'cube_150', age: 7 }] : []),
      ...(n28 > 0 ? [{ count: Math.min(12, n28), type: 'cube_150', age: 28 }] : []),
    ];
    if (!plan.length) return setMsg({ tone: 'error', text: t('samples.v.noSpecimens') });
    if (f.note.trim() && !f.customer.trim()) return setMsg({ tone: 'error', text: t('samples.v.customerForDelivery') });
    const fm: Record<string, number> = {};
    const s = num(f.slump);
    if (s !== null) fm.slump_mm = roundSlump(s);
    const ct = num(f.ctemp);
    if (ct !== null) fm.concrete_temp_c = ct;
    const at = num(f.atemp);
    if (at !== null) fm.ambient_temp_c = at;
    const air = num(f.air);
    if (air !== null) fm.air_content_pct = Math.round(air * 10) / 10;

    setBusy(true);
    const { data, error } = await requireSupabase().rpc('create_sample', {
      p_sample: {
        company_id: activeCompany!.company_id,
        concrete_class: cls || null,
        consistency_class: slumpClass || null,
        sampled_at: new Date().toISOString(),
        customer_name: f.customer.trim() || null,
        site_name: f.site.trim() || null,
        delivery_note_no: f.note.trim() || null,
        truck_plate: f.plate.trim() || null,
        truck_departure_time: f.dep || null,
        truck_arrival_time: f.arr || null,
        // Only sampled deliveries are recorded: the delivery comes from this entry.
        ...(f.note.trim() || f.customer.trim()
          ? {
              delivery: {
                delivery_no: f.note.trim() || null,
                customer_name: f.customer.trim() || null,
                site_name: f.site.trim() || null,
                truck_plate: f.plate.trim() || null,
                departure: f.dep || null,
                arrival: f.arr || null,
                concrete_class: cls || null,
                consistency_class: slumpClass || null,
              },
            }
          : {}),
        structural_element: f.element.trim() || null,
        field_measurements: fm,
      },
      p_specimens: plan,
    });
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: friendlyError(error.message, locale) });
    const { data: row } = await requireSupabase().from('samples').select('sample_no').eq('id', data as string).maybeSingle();
    setMsg({ tone: 'success', text: t('samples.created', { no: row?.sample_no ?? '' }) });
    setF(empty);
    setRecent(await fetchRecent());
  }

  return (
    <Screen>
      <Title>{t('mobile.sampleTab')}</Title>
      <Muted>{t('mobile.sampleIntro')}</Muted>
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}

      <Card>
        <Text style={styles.section}>{t('samples.f.concreteClass')}</Text>
        <Chips value={cls} options={CLASSES} onChange={setCls} />
        <Text style={styles.section}>{t('samples.f.consistency')}</Text>
        <Chips value={slumpClass} options={SLUMP} onChange={setSlumpClass} />
        <TextField label={t('samples.f.site')} value={f.site} onChangeText={set('site')} autoComplete="off" />
        <TextField label={t('samples.f.customer')} value={f.customer} onChangeText={set('customer')} autoComplete="off" />
        <TextField label={t('samples.f.element')} value={f.element} onChangeText={set('element')} autoComplete="off" />
      </Card>

      <Card>
        <Text style={styles.section}>{t('samples.truck')}</Text>
        <TextField label={t('samples.f.truckPlate')} value={f.plate} onChangeText={set('plate')} autoCapitalize="characters" autoComplete="off" placeholder="33 ABC 123" />
        <TextField label={t('samples.f.deliveryNote')} value={f.note} onChangeText={set('note')} autoComplete="off" />
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField label={t('samples.f.truckTime')} value={f.dep} onChangeText={set('dep')} placeholder="08:40" keyboardType="numbers-and-punctuation" maxLength={5} />
          </View>
          <View style={styles.flex}>
            <TextField label={t('samples.f.truckArrival')} value={f.arr} onChangeText={set('arr')} placeholder="09:25" keyboardType="numbers-and-punctuation" maxLength={5} />
          </View>
        </View>
      </Card>

      <Card>
        <Text style={styles.section}>{t('samples.sectionFresh')}</Text>
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField label={`${t('samples.f.slump')} (mm)`} value={f.slump} onChangeText={set('slump')} keyboardType="decimal-pad" />
          </View>
          <View style={styles.flex}>
            <TextField label={`${t('samples.f.air')} (%)`} value={f.air} onChangeText={set('air')} keyboardType="decimal-pad" />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField label={`${t('samples.f.concreteTemp')} (°C)`} value={f.ctemp} onChangeText={set('ctemp')} keyboardType="decimal-pad" />
          </View>
          <View style={styles.flex}>
            <TextField label={`${t('samples.f.ambientTemp')} (°C)`} value={f.atemp} onChangeText={set('atemp')} keyboardType="decimal-pad" />
          </View>
        </View>
      </Card>

      <Card>
        <Text style={styles.section}>{t('mobile.cubesTitle')}</Text>
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField label={t('mobile.cubes7')} value={f.n7} onChangeText={set('n7')} keyboardType="number-pad" maxLength={2} />
          </View>
          <View style={styles.flex}>
            <TextField label={t('mobile.cubes28')} value={f.n28} onChangeText={set('n28')} keyboardType="number-pad" maxLength={2} />
          </View>
        </View>
        <Muted>{t('mobile.cubesHint')}</Muted>
      </Card>

      <Button label={t('samples.save')} onPress={save} loading={busy} />

      {recent.length ? (
        <Card>
          <Text style={styles.section}>{t('samples.listTitle')}</Text>
          {recent.map((r) => (
            <View key={r.id} style={styles.recent}>
              <Text style={styles.recentNo}>{r.sample_no}</Text>
              <Text style={styles.recentMeta}>{[r.concrete_class, r.site_name].filter(Boolean).join(' · ')}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.md },
  section: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: colors.graphite900, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chip: { borderWidth: 1, borderColor: colors.concrete300, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: 8, backgroundColor: colors.white },
  chipOn: { backgroundColor: colors.graphite900, borderColor: colors.graphite900 },
  chipText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: colors.graphite700 },
  chipTextOn: { color: colors.white },
  recent: { paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.concrete200 },
  recentNo: { fontFamily: fonts.display, fontSize: fontSize.md, color: colors.graphite900 },
  recentMeta: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.concrete500 },
});
```

### `apps/mobile/src/app/(app)/(tabs)/lab.tsx`

```tsx
import { COMPRESSIVE_STRENGTH, calculateCompressiveStrength, meanStrength, type SpecimenType } from '@betoniq/calculations';
import { colors, fonts, fontSize, radius, spacing, friendlyError } from '@betoniq/shared';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, LoadingView, Muted, Notice, Screen, TextField, Title } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Spec = { id: string; sample_id: string; specimen_no: number; specimen_type: string; planned_test_age_days: number | null };
type Group = { key: string; sampleId: string; sampleNo: string; age: number; due: string; label: string; specs: Spec[] };

const num = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/** "Kırım": the lab technician sees what is due and enters failure loads. */
export default function LabScreen() {
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [loads, setLoads] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  const fetchGroups = useCallback(async (): Promise<Group[]> => {
    if (!activeCompany) return [];
    const limit = new Date(Date.now() + 3 * 3600_000 + 7 * 86_400_000).toISOString().slice(0, 10);
    // Groups (sample + age) due within 7 days, computed in the database.
    const { data } = await requireSupabase().rpc('due_sample_groups', { p_company_id: activeCompany.company_id, p_until: limit });
    return (data ?? []).map((r) => ({
      key: `${r.sample_id}-${r.age_days}`,
      sampleId: r.sample_id,
      sampleNo: r.sample_no,
      age: r.age_days,
      due: r.due_on,
      label: [r.concrete_class, r.site_name].filter(Boolean).join(' · '),
      specs: (r.specimens as unknown as { id: string; no: number; type: string }[]).map((s) => ({
        id: s.id,
        sample_id: r.sample_id,
        specimen_no: s.no,
        specimen_type: s.type,
        planned_test_age_days: r.age_days,
      })),
    }));
  }, [activeCompany]);

  useEffect(() => {
    let alive = true;
    fetchGroups().then((g) => {
      if (alive) setGroups(g);
    });
    return () => {
      alive = false;
    };
  }, [fetchGroups]);
  const [today] = useState(() => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10));

  if (!permissions.has('lab.write')) {
    return (
      <Screen>
        <Title>{t('mobile.labTab')}</Title>
        <Notice tone="info">{t('samples.labWriterRequired')}</Notice>
      </Screen>
    );
  }
  if (!groups) return <LoadingView />;

  async function save(g: Group) {
    setMsg(null);
    const entries = g.specs.filter((s) => num(loads[s.id] ?? '') !== null);
    if (!entries.length) return setMsg({ tone: 'error', text: t('samples.v.noResults') });
    let results;
    try {
      results = entries.map((s) => {
        const r = calculateCompressiveStrength({ specimenType: s.specimen_type as SpecimenType, loadKn: num(loads[s.id]!)! });
        return { specimen_id: s.id, raw: { max_load_kn: num(loads[s.id]!)!, failure_type: 'satisfactory' }, value: r.strengthMpa, details: r };
      });
    } catch {
      return setMsg({ tone: 'error', text: t('samples.calc.load') });
    }
    setBusy(true);
    const { error } = await requireSupabase().rpc('record_compressive_tests', {
      p_sample_id: g.sampleId,
      p_age_days: g.age,
      p_tested_at: new Date().toISOString(),
      p_method: COMPRESSIVE_STRENGTH.method,
      p_version: COMPRESSIVE_STRENGTH.version,
      p_results: results,
    });
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: friendlyError(error.message, locale) });
    setMsg({ tone: 'success', text: t('samples.testedSaved', { age: g.age }) });
    setOpen(null);
    setLoads({});
    setGroups(await fetchGroups());
  }

  return (
    <Screen>
      <Title>{t('mobile.labTab')}</Title>
      <Muted>{t('mobile.labIntro')}</Muted>
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      {groups.length === 0 ? <Notice tone="info">{t('samples.noneSoon')}</Notice> : null}
      {groups.map((g) => {
        const late = g.due < today;
        const isToday = g.due === today;
        const values = g.specs
          .map((s) => {
            const l = num(loads[s.id] ?? '');
            if (l === null || l <= 0) return null;
            try {
              return calculateCompressiveStrength({ specimenType: s.specimen_type as SpecimenType, loadKn: l }).strengthMpa;
            } catch {
              return null;
            }
          })
          .filter((v): v is number => v !== null);
        const mean = meanStrength(values);
        return (
          <Card key={g.key}>
            <Pressable accessibilityRole="button" onPress={() => setOpen(open === g.key ? null : g.key)} style={styles.head}>
              <View style={[styles.age, late ? styles.ageLate : isToday ? styles.ageToday : null]}>
                <Text style={styles.ageNum}>{g.age}</Text>
                <Text style={styles.ageUnit}>{t('samples.dayShort')}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.no}>{g.sampleNo}</Text>
                <Text style={styles.meta}>
                  {g.due.split('-').reverse().join('.')}
                  {late ? ` · ${t('samples.late')}` : isToday ? ` · ${t('samples.today')}` : ''}
                  {g.label ? ` · ${g.label}` : ''}
                </Text>
              </View>
            </Pressable>
            {open === g.key ? (
              <View style={styles.body}>
                {g.specs.map((s) => (
                  <TextField
                    key={s.id}
                    label={`#${s.specimen_no} · ${t(`samples.types.${s.specimen_type}` as never)} · ${t('samples.f.load')} (kN)`}
                    value={loads[s.id] ?? ''}
                    onChangeText={(v) => setLoads((p) => ({ ...p, [s.id]: v }))}
                    keyboardType="decimal-pad"
                  />
                ))}
                <Text style={styles.mean}>
                  {t('samples.mean')}: {mean !== null ? `${mean.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR')} MPa` : '—'}
                </Text>
                <Button label={t('samples.saveResults')} onPress={() => save(g)} loading={busy} />
              </View>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  age: { width: 52, height: 52, borderRadius: radius.lg, backgroundColor: colors.graphite900, alignItems: 'center', justifyContent: 'center' },
  ageLate: { backgroundColor: '#B91C1C' },
  ageToday: { backgroundColor: '#B45309' },
  ageNum: { fontFamily: fonts.display, fontSize: fontSize.lg, color: colors.white, lineHeight: fontSize.lg + 2 },
  ageUnit: { fontFamily: fonts.body, fontSize: 10, color: colors.white },
  no: { fontFamily: fonts.display, fontSize: fontSize.md, color: colors.graphite900 },
  meta: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.concrete500 },
  body: { marginTop: spacing.md, gap: spacing.xs },
  mean: { fontFamily: fonts.display, fontSize: fontSize.lg, color: colors.graphite900, marginVertical: spacing.sm },
});
```

---

## 10. Testler (veritabanı)

### `packages/db-tests/src/samples-lab.test.ts`

```ts
/**
 * Samples, specimens and compressive tests (create_sample / record_compressive_tests).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from './db.js';
import { seedFixture, U, type Fixture } from './fixtures.js';

let db: TestDb;
let f: Fixture;

beforeAll(async () => {
  db = await createTestDb();
  f = await seedFixture(db);
});

afterAll(async () => {
  await db?.close();
});

const PLAN = JSON.stringify([
  { count: 3, type: 'cube_150', age: 7 },
  { count: 3, type: 'cube_150', age: 28 },
]);

async function createSample(userId: string, company = f.companyA, plant: string | null = f.plantA1) {
  const sample = JSON.stringify({
    company_id: company,
    plant_id: plant,
    concrete_class: 'C30/37',
    sampled_at: '2026-11-01T09:00:00Z',
    customer_name: 'Yapı A.Ş.',
    site_name: 'Konut şantiyesi',
    delivery_note_no: 'IRS-1001',
    truck_plate: '33 abc 123',
    truck_departure_time: '08:40',
    truck_arrival_time: '09:25',
    field_measurements: { slump_mm: 150, concrete_temp_c: 18 },
  });
  const rows = await db.as<{ id: string }>(userId, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [sample, PLAN]);
  return rows[0]!.id;
}

describe('create_sample', () => {
  it('field operator registers a sample with numbered specimens in one go', async () => {
    const id = await createSample(U.frank);
    const s = await db.as<{ sample_no: string; status: string; customer_name: string; sampled_by: string; truck_plate: string; truck_departure_time: string; truck_arrival_time: string }>(
      U.frank,
      `select sample_no, status, customer_name, sampled_by, truck_plate, truck_departure_time::text, truck_arrival_time::text from public.samples where id = $1`,
      [id],
    );
    expect(s[0]).toMatchObject({ status: 'curing', customer_name: 'Yapı A.Ş.', sampled_by: U.frank, truck_plate: '33 ABC 123', truck_departure_time: '08:40:00', truck_arrival_time: '09:25:00' });
    expect(s[0]?.sample_no).toMatch(/^NMN-\d{4}-\d{5}$/);
    const sp = await db.as<{ specimen_no: number; planned_test_age_days: number }>(
      U.frank,
      `select specimen_no, planned_test_age_days from public.sample_specimens where sample_id = $1 order by specimen_no`,
      [id],
    );
    expect(sp.map((x) => x.planned_test_age_days)).toEqual([7, 7, 7, 28, 28, 28]);
    expect(sp.map((x) => x.specimen_no)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('is all-or-nothing: an invalid specimen row leaves no sample behind', async () => {
    const before = await db.admin<{ n: number }>(`select count(*)::int as n from public.samples`);
    await expect(
      db.as(U.frank, `select public.create_sample($1::jsonb, $2::jsonb)`, [
        JSON.stringify({ company_id: f.companyA, plant_id: f.plantA1, sampled_at: '2026-11-01T09:00:00Z' }),
        JSON.stringify([{ count: 50, type: 'cube_150', age: 7 }]),
      ]),
    ).rejects.toThrow(/1 ile 12/);
    const after = await db.admin<{ n: number }>(`select count(*)::int as n from public.samples`);
    expect(after[0]?.n).toBe(before[0]?.n);
  });

  it('respects tenant, permission and plant restrictions', async () => {
    await expect(createSample(U.erin, f.companyA)).rejects.toThrow(/row-level security|Numara üretme/i);
    await expect(createSample(U.paul)).rejects.toThrow(/row-level security|Numara üretme/i); // production operator
    await expect(createSample(U.frank, f.companyA, f.plantA2)).rejects.toThrow(/row-level security/i); // plant A1 only
  });
});

describe('record_compressive_tests', () => {
  it('lab technician records the 7-day tests; specimens become tested and the sample in testing', async () => {
    const id = await createSample(U.bob);
    const specimens = await db.as<{ id: string }>(
      U.bob,
      `select id from public.sample_specimens where sample_id = $1 and planned_test_age_days = 7 order by specimen_no`,
      [id],
    );
    const results = specimens.map((s, i) => ({ specimen_id: s.id, raw: { max_load_kn: 800 + i }, value: [35.6, 35.7, 35.8][i], details: {} }));
    await db.as(U.bob, `select public.record_compressive_tests($1, 7, now(), 'compressive_strength', '2.0.0', $2::jsonb)`, [
      id,
      JSON.stringify(results),
    ]);
    const s = await db.as<{ status: string }>(U.bob, `select status from public.samples where id = $1`, [id]);
    expect(s[0]?.status).toBe('in_testing');
    const tested = await db.as<{ n: number }>(
      U.bob,
      `select count(*)::int as n from public.sample_specimens where sample_id = $1 and status = 'tested'`,
      [id],
    );
    expect(tested[0]?.n).toBe(3);
    const values = await db.as<{ calc_value: string; status: string }>(
      U.bob,
      `select r.calc_value, r.status from public.test_results r join public.test_sessions ts on ts.id = r.test_session_id
        where ts.sample_id = $1 order by r.sequence_no`,
      [id],
    );
    expect(values.map((v) => Number(v.calc_value))).toEqual([35.6, 35.7, 35.8]);
    expect(values.every((v) => v.status === 'final')).toBe(true);

    // A specimen cannot be tested twice.
    await expect(
      db.as(U.bob, `select public.record_compressive_tests($1, 7, now(), 'compressive_strength', '2.0.0', $2::jsonb)`, [
        id,
        JSON.stringify([results[0]]),
      ]),
    ).rejects.toThrow(/zaten kırılmış/);
  });

  it('a final result can only change with a reason (revision kept)', async () => {
    const id = await createSample(U.bob);
    const [sp] = await db.as<{ id: string }>(U.bob, `select id from public.sample_specimens where sample_id = $1 limit 1`, [id]);
    await db.as(U.bob, `select public.record_compressive_tests($1, 7, now(), 'compressive_strength', '2.0.0', $2::jsonb)`, [
      id,
      JSON.stringify([{ specimen_id: sp!.id, raw: { max_load_kn: 800 }, value: 35.6, details: {} }]),
    ]);
    const [r] = await db.as<{ id: string }>(U.bob, `select id from public.test_results where sample_specimen_id = $1`, [sp!.id]);
    await expect(db.as(U.bob, `update public.test_results set calc_value = 40 where id = $1`, [r!.id])).rejects.toThrow(/gerekçesi/);
    await db.as(U.bob, `update public.test_results set calc_value = 40, change_reason = 'Yük yanlış okundu' where id = $1`, [r!.id]);
    const rev = await db.admin<{ n: number }>(`select count(*)::int as n from public.test_result_revisions where test_result_id = $1`, [r!.id]);
    expect(rev[0]?.n).toBe(1);
  });

  it('only lab.approve may approve a session', async () => {
    const id = await createSample(U.bob);
    const [sp] = await db.as<{ id: string }>(U.bob, `select id from public.sample_specimens where sample_id = $1 limit 1`, [id]);
    const [row] = await db.as<{ s: string }>(
      U.bob,
      `select public.record_compressive_tests($1, 7, now(), 'compressive_strength', '2.0.0', $2::jsonb) as s`,
      [id, JSON.stringify([{ specimen_id: sp!.id, raw: { max_load_kn: 800 }, value: 35.6, details: {} }])],
    );
    await expect(
      db.as(U.bob, `update public.test_sessions set status = 'approved', approved_by = $2, approved_at = now() where id = $1`, [row!.s, U.bob]),
    ).rejects.toThrow(/onaylama yetkiniz yok/);
    const ok = await db.as<{ status: string }>(
      U.alice,
      `update public.test_sessions set status = 'approved', approved_by = $2, approved_at = now() where id = $1 returning status`,
      [row!.s, U.alice],
    );
    expect(ok[0]?.status).toBe('approved');
  });

  it('another company cannot record tests on this sample', async () => {
    const id = await createSample(U.bob);
    await expect(
      db.as(U.erin, `select public.record_compressive_tests($1, 7, now(), 'compressive_strength', '2.0.0', '[{}]'::jsonb)`, [id]),
    ).rejects.toThrow(/Numune bulunamadı/);
  });
});

describe('recipes and deliveries -> sample', () => {
  it('production operator adds customer, site and delivery; the sample takes its details from the delivery', async () => {
    const [cust] = await db.as<{ id: string }>(
      U.paul,
      `insert into public.customers (company_id, name) values ($1, 'Parasayar İnşaat') returning id`,
      [f.companyA],
    );
    const [proj] = await db.as<{ id: string }>(
      U.paul,
      `insert into public.projects (company_id, customer_id, name) values ($1, $2, 'PARASAYAR RESİDANCE') returning id`,
      [f.companyA, cust!.id],
    );
    const [rec] = await db.as<{ id: string }>(
      U.alice,
      `insert into public.recipes (company_id, code, concrete_class, consistency_class, cement_kg, water_kg) values ($1, 'R-30-S4', 'C30/37', 'S4', 350, 175) returning id`,
      [f.companyA],
    );
    await expect(
      db.as(U.paul, `insert into public.recipes (company_id, code, concrete_class) values ($1, 'X', 'C25/30')`, [f.companyA]),
    ).rejects.toThrow(/row-level security/i);
    const [del] = await db.as<{ id: string }>(
      U.paul,
      `insert into public.deliveries (company_id, plant_id, customer_id, project_id, recipe_id, delivery_no, delivered_at, arrived_at,
         concrete_class, consistency_class, truck_plate, quantity_m3)
       values ($1, $2, $3, $4, $5, 'IRS-77', '2026-12-01T05:40:00Z', '2026-12-01T06:25:00Z', 'C30/37', 'S4', '33 ABC 123', 9) returning id`,
      [f.companyA, f.plantA1, cust!.id, proj!.id, rec!.id],
    );
    const [s] = await db.as<{ id: string }>(U.frank, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [
      JSON.stringify({ company_id: f.companyA, delivery_id: del!.id, sampled_at: '2026-12-01T06:40:00Z', site_name: 'yanlış yazım' }),
      JSON.stringify([{ count: 3, type: 'cube_150', age: 28 }]),
    ]);
    const row = await db.as<Record<string, string>>(
      U.frank,
      `select delivery_id, customer_name, site_name, delivery_note_no, truck_plate, concrete_class, consistency_class,
              truck_departure_time::text as dep, truck_arrival_time::text as arr, plant_id
         from public.samples where id = $1`,
      [s!.id],
    );
    expect(row[0]).toMatchObject({
      delivery_id: del!.id,
      customer_name: 'Parasayar İnşaat',
      site_name: 'PARASAYAR RESİDANCE',
      delivery_note_no: 'IRS-77',
      truck_plate: '33 ABC 123',
      concrete_class: 'C30/37',
      consistency_class: 'S4',
      dep: '08:40:00',
      arr: '09:25:00',
      plant_id: f.plantA1,
    });
  });
});

describe('delivery recorded from the sample entry', () => {
  it('field operator (no delivery/customer permission) records sample + delivery; names are matched ignoring case', async () => {
    const mk = (site: string, no: string) =>
      db.as<{ id: string }>(U.frank, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [
        JSON.stringify({
          company_id: f.companyA,
          plant_id: f.plantA1,
          concrete_class: 'C30/37',
          consistency_class: 'S4',
          sampled_at: '2026-12-01T07:00:00Z',
          delivery: { delivery_no: no, customer_name: 'Ilıcalı Yapı', site_name: site, truck_plate: '33 xy 99', departure: '09:10', arrival: '09:55' },
        }),
        JSON.stringify([{ count: 3, type: 'cube_150', age: 28 }]),
      ]);
    const [a] = await mk('ILICALI KAPLICA', 'IRS-501');
    const [b] = await mk('  ılıcalı   kaplıca ', 'IRS-502');
    const rows = await db.admin<{ project_id: string; customer_id: string; delivery_id: string; site_name: string; truck_plate: string; dep: string; arr: string }>(
      `select project_id, customer_id, delivery_id, site_name, truck_plate, truck_departure_time::text dep, truck_arrival_time::text arr
         from public.samples where id = any($1::uuid[]) order by delivery_note_no`,
      [[a!.id, b!.id]],
    );
    expect(rows[0]?.delivery_id).toBeTruthy();
    expect(rows[0]?.project_id).toBe(rows[1]?.project_id); // same site despite different spelling
    expect(rows[0]?.site_name).toBe(rows[1]?.site_name);
    expect(rows[0]).toMatchObject({ truck_plate: '33 XY 99', dep: '09:10:00', arr: '09:55:00' });
    const deliveries = await db.admin<{ n: number }>(`select count(*)::int n from public.deliveries where delivery_no in ('IRS-501','IRS-502')`);
    expect(deliveries[0]?.n).toBe(2);
  });

  it('another company cannot use it', async () => {
    await expect(
      db.as(U.erin, `select public.create_sample($1::jsonb, $2::jsonb)`, [
        JSON.stringify({ company_id: f.companyA, sampled_at: '2026-12-01T07:00:00Z', delivery: { delivery_no: 'X', customer_name: 'Y' } }),
        JSON.stringify([{ count: 1, type: 'cube_150', age: 7 }]),
      ]),
    ).rejects.toThrow(/yetkiniz yok/);
  });
});

describe('due_sample_groups (audit item Y1: no silent truncation)', () => {
  const day = (offset: number) => new Date(Date.parse('2026-12-04T09:00:00Z') + offset * 86_400_000).toISOString();
  async function mk(userId: string, company: string, sampledAt: string, plan: object[]) {
    const [r] = await db.as<{ id: string }>(userId, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [
      JSON.stringify({ company_id: company, plant_id: company === f.companyA ? f.plantA1 : null, concrete_class: 'C30/37', sampled_at: sampledAt }),
      JSON.stringify(plan),
    ]);
    return r!.id;
  }

  it('groups specimens per sample and age, computes the due date and filters by it', async () => {
    const a = await mk(U.bob, f.companyA, day(-7), [{ count: 3, type: 'cube_150', age: 7 }, { count: 3, type: 'cube_150', age: 28 }]);
    const rows = await db.as<{ sample_id: string; age_days: number; due_on: string; specimen_count: number; specimens: unknown[] }>(
      U.bob,
      `select sample_id, age_days, due_on::text due_on, specimen_count, specimens from public.due_sample_groups($1, '2026-12-04') where sample_id = $2`,
      [f.companyA, a],
    );
    expect(rows).toHaveLength(1); // the 28-day group is not due yet
    expect(rows[0]).toMatchObject({ age_days: 7, due_on: '2026-12-04', specimen_count: 3 });
    expect(rows[0]?.specimens).toHaveLength(3);
    const all = await db.as<{ age_days: number }>(U.bob, `select age_days from public.due_sample_groups($1, null) where sample_id = $2 order by age_days`, [f.companyA, a]);
    expect(all.map((x) => x.age_days)).toEqual([7, 28]);
  });

  it('is not limited to 1000 specimens: 400 samples x 6 specimens come back as 800 groups', async () => {
    const before = await db.as<{ n: number }>(U.bob, `select count(*)::int n from public.due_sample_groups($1, null)`, [f.companyA]);
    await db.admin(
      `with s as (
         insert into public.samples (company_id, plant_id, sample_no, concrete_class, sampled_at, status)
         select $1, $2, 'BULK-' || g, 'C30/37', '2026-11-01T09:00:00Z', 'curing' from generate_series(1, 400) g
         returning id)
       insert into public.sample_specimens (company_id, sample_id, specimen_no, specimen_type, planned_test_age_days, status)
       select $1, s.id, n, 'cube_150', case when n <= 3 then 7 else 28 end, 'curing' from s, generate_series(1, 6) n`,
      [f.companyA, f.plantA1],
    );
    const after = await db.as<{ n: number }>(U.bob, `select count(*)::int n from public.due_sample_groups($1, null)`, [f.companyA]);
    expect(after[0]!.n - before[0]!.n).toBe(800);
    const specimens = await db.as<{ n: number }>(U.bob, `select coalesce(sum(specimen_count),0)::int n from public.due_sample_groups($1, null)`, [f.companyA]);
    expect(specimens[0]!.n).toBeGreaterThan(2400); // well past the old 1000-row cut
  });

  it('respects tenants and drops tested or cancelled specimens', async () => {
    const own = await db.as<{ n: number }>(U.erin, `select count(*)::int n from public.due_sample_groups($1, null)`, [f.companyA]);
    expect(own[0]?.n).toBe(0); // company B cannot see company A
    const s = await mk(U.bob, f.companyA, day(-8), [{ count: 2, type: 'cube_150', age: 7 }]);
    await db.admin(`update public.samples set status = 'cancelled' where id = $1`, [s]);
    const rows = await db.as(U.bob, `select 1 from public.due_sample_groups($1, null) where sample_id = $2`, [f.companyA, s]);
    expect(rows).toHaveLength(0);
  });
});
```

### `packages/db-tests/src/aggregate-tests.test.ts`

```ts
/**
 * Milestone 04 - aggregate cards (user limits) and aggregate tests
 * (sieve analysis, methylene blue): tenant isolation, roles, final lock.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from './db.js';
import { seedFixture, U, type Fixture } from './fixtures.js';

let db: TestDb;
let f: Fixture;
let sandA: string;
let sandB: string;
let sieveMethod: string;
let mbMethod: string;

const RLS = /row-level security/i;

beforeAll(async () => {
  db = await createTestDb();
  f = await seedFixture(db);
  sieveMethod = (await db.admin<{ id: string }>(`select id from public.test_methods where company_id is null and code = 'AGG_SIEVE'`))[0]!.id;
  mbMethod = (await db.admin<{ id: string }>(`select id from public.test_methods where company_id is null and code = 'AGG_METHYLENE_BLUE'`))[0]!.id;

  sandA = (
    await db.as<{ id: string }>(
      U.alice,
      `insert into public.aggregate_sources (company_id, plant_id, name, material_type, size_fraction, limits, test_interval_days)
       values ($1, $2, '0-4 kırma kum', 'crushed_sand', '0-4', $3, 7) returning id`,
      [f.companyA, f.plantA1, JSON.stringify({ sieve: [{ sizeMm: 4, minPassingPct: 85, maxPassingPct: 100 }], maxMbValue: 2 })],
    )
  )[0]!.id;
  sandB = (
    await db.as<{ id: string }>(
      U.erin,
      `insert into public.aggregate_sources (company_id, name, material_type, size_fraction) values ($1, 'B kum', 'natural_sand', '0-2') returning id`,
      [f.companyB],
    )
  )[0]!.id;
});

afterAll(async () => {
  await db?.close();
});

async function insertTest(userId: string, status = 'draft', method = mbMethod, source = sandA, company = f.companyA) {
  return db.as<{ id: string; status: string; tested_by: string | null }>(
    userId,
    `insert into public.aggregate_tests (company_id, plant_id, aggregate_source_id, test_method_id, tested_at, tested_by,
       raw_measurements, calc_results, calculation_method, calculation_version, conformity, status)
     values ($1, $2, $3, $4, now(), $5, '{"sample_mass_g":200,"dye_volume_ml":30}', '{"mbValue":1.5}', 'methylene_blue', '1.0.0',
       'conforming', $6) returning id, status, tested_by`,
    [company, company === f.companyA ? f.plantA1 : null, source, method, userId, status],
  );
}

describe('methods', () => {
  it('sieve analysis and methylene blue are global, readable by staff; fines is retired', async () => {
    const rows = await db.as<{ code: string; is_active: boolean }>(
      U.bob,
      `select code, is_active from public.test_methods where category = 'aggregate' order by code`,
    );
    expect(rows).toContainEqual({ code: 'AGG_SIEVE', is_active: true });
    expect(rows).toContainEqual({ code: 'AGG_METHYLENE_BLUE', is_active: true });
    expect(rows).toContainEqual({ code: 'AGG_FINES', is_active: false });
  });
});

describe('aggregate cards', () => {
  it('stores user limits and test interval', async () => {
    const rows = await db.as<{ limits: { maxMbValue: number }; test_interval_days: number }>(
      U.bob,
      `select limits, test_interval_days from public.aggregate_sources where id = $1`,
      [sandA],
    );
    expect(rows[0]?.limits.maxMbValue).toBe(2);
    expect(rows[0]?.test_interval_days).toBe(7);
  });

  it('defaults to no limits (the system never supplies limits)', async () => {
    const rows = await db.as<{ limits: object }>(U.erin, `select limits from public.aggregate_sources where id = $1`, [sandB]);
    expect(rows[0]?.limits).toEqual({});
  });

  it('rejects a non-object limits value and an out-of-range interval', async () => {
    await expect(db.as(U.alice, `update public.aggregate_sources set limits = '[]' where id = $1`, [sandA])).rejects.toThrow();
    await expect(db.as(U.alice, `update public.aggregate_sources set test_interval_days = 0 where id = $1`, [sandA])).rejects.toThrow();
  });

  it('is invisible to and not writable by another company', async () => {
    expect(await db.as(U.erin, `select id from public.aggregate_sources where id = $1`, [sandA])).toEqual([]);
    expect(await db.as(U.erin, `update public.aggregate_sources set name = 'x' where id = $1 returning id`, [sandA])).toEqual([]);
    expect(await db.as(U.alice, `select id from public.aggregate_sources where id = $1`, [sandB])).toEqual([]);
  });

  it('roles without aggregate.write cannot create cards', async () => {
    await expect(
      db.as(U.paul, `insert into public.aggregate_sources (company_id, name, material_type) values ($1, 'x kum', 'natural_sand')`, [f.companyA]),
    ).rejects.toThrow(RLS);
  });
});

describe('aggregate tests', () => {
  it('lab technician records a methylene blue test', async () => {
    const [row] = await insertTest(U.bob);
    expect(row?.status).toBe('draft');
    expect(row?.tested_by).toBe(U.bob);
  });

  it('another company cannot see or add tests to this aggregate', async () => {
    const [row] = await insertTest(U.bob);
    expect(await db.as(U.erin, `select id from public.aggregate_tests where id = $1`, [row!.id])).toEqual([]);
    await expect(insertTest(U.erin, 'draft', mbMethod, sandA, f.companyB)).rejects.toThrow();
  });

  it('production operator (no aggregate.write) cannot record tests', async () => {
    await expect(insertTest(U.paul)).rejects.toThrow(RLS);
  });

  it('rejects a non-aggregate method', async () => {
    await expect(insertTest(U.bob, 'draft', f.methodCompressive)).rejects.toThrow(/agrega deneyi değil/);
  });

  it('accepts "no_limits" as an outcome', async () => {
    const [row] = await insertTest(U.bob);
    const updated = await db.as<{ conformity: string }>(
      U.bob,
      `update public.aggregate_tests set conformity = 'no_limits' where id = $1 returning conformity`,
      [row!.id],
    );
    expect(updated[0]?.conformity).toBe('no_limits');
  });

  it('a draft can be edited and finalised', async () => {
    const [row] = await insertTest(U.bob);
    await db.as(U.bob, `update public.aggregate_tests set raw_measurements = '{"sample_mass_g":201,"dye_volume_ml":30}' where id = $1`, [row!.id]);
    const fin = await db.as<{ status: string }>(U.bob, `update public.aggregate_tests set status = 'final' where id = $1 returning status`, [row!.id]);
    expect(fin[0]?.status).toBe('final');
  });

  it('a final result cannot be edited or soft-deleted', async () => {
    const [row] = await insertTest(U.bob, 'final');
    await expect(
      db.as(U.bob, `update public.aggregate_tests set calc_results = '{"mbValue":0.5}' where id = $1`, [row!.id]),
    ).rejects.toThrow(/Kesinleşmiş/);
    await expect(db.as(U.bob, `update public.aggregate_tests set status = 'draft' where id = $1`, [row!.id])).rejects.toThrow(/Kesinleşmiş/);
    await expect(db.as(U.alice, `update public.aggregate_tests set deleted_at = now() where id = $1`, [row!.id])).rejects.toThrow(/Kesinleşmiş/);
  });

  it('a final result can be invalidated only with a reason, then it is frozen', async () => {
    const [row] = await insertTest(U.bob, 'final');
    await expect(db.as(U.bob, `update public.aggregate_tests set status = 'invalidated' where id = $1`, [row!.id])).rejects.toThrow(/gerekçe/);
    await db.as(U.bob, `update public.aggregate_tests set status = 'invalidated', invalidation_reason = 'Yanlış numune' where id = $1`, [row!.id]);
    await expect(db.as(U.bob, `update public.aggregate_tests set notes = 'x' where id = $1`, [row!.id])).rejects.toThrow(/İptal edilmiş/);
  });

  it('tests are never hard-deleted and every change is audited', async () => {
    const [row] = await insertTest(U.bob);
    await expect(db.admin(`delete from public.aggregate_tests where id = $1`, [row!.id])).rejects.toThrow(/kalıcı olarak silinemez/);
    const audit = await db.admin<{ n: number }>(
      `select count(*)::int as n from public.audit_logs where table_name = 'aggregate_tests' and record_id = $1`,
      [row!.id],
    );
    expect(audit[0]?.n).toBeGreaterThan(0);
  });
});
```

### `packages/validation/src/samples.test.ts`

```ts
import { describe, expect, it } from 'vitest';

import { sampleSchema } from './index';

const base = {
  delivery_id: '',
  sampled_at: '2026-12-01T09:00',
  plant_id: '',
  concrete_class: 'C30/37',
  customer_name: '',
  site_name: '',
  delivery_note_no: '',
  consistency_class: 'S4',
  structural_element: '',
  sampling_location: '',
  notes: '',
  slump_mm: '',
  concrete_temp_c: '',
  ambient_temp_c: '',
  air_content_pct: '',
  fresh_density: '',
  specimens: [{ count: '3', type: 'cube_150', age: '28', curing: 'water_tank' }],
};

describe('sample form times', () => {
  it('accepts HH:MM from a time input', () => {
    const r = sampleSchema.safeParse({ ...base, truck_plate: '', truck_departure_time: '15:23', truck_arrival_time: '17:24' });
    expect(r.success).toBe(true);
    if (r.success) expect([r.data.truck_departure_time, r.data.truck_arrival_time]).toEqual(['15:23', '17:24']);
  });
  it('accepts empty and rejects impossible times', () => {
    expect(sampleSchema.safeParse({ ...base, truck_plate: '', truck_departure_time: '', truck_arrival_time: '' }).success).toBe(true);
    expect(sampleSchema.safeParse({ ...base, truck_plate: '', truck_departure_time: '25:00', truck_arrival_time: '' }).success).toBe(false);
  });
});
```
