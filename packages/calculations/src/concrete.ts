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
