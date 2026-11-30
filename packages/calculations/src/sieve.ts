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
