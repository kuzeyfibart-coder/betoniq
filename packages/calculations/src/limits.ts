/**
 * Conformity checks. Two independent envelopes:
 *  - "standard": reference limits from the owner's standards (standard-limits.ts),
 *    chosen per aggregate (grading category, fines category);
 *  - "own": limits the USER entered (supplier declaration / own specification).
 * Nothing is invented: with no limits the result is 'no_limits', never 'conforming'.
 */
import type { SieveResult } from './sieve';
import { FINES_CATEGORIES, gradingCategoriesFor, standardEnvelope, type FinesCategory, type GradingCategory } from './standard-limits';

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
  if (d === null || D === null) return [];
  // No category stored: the standard's first (default) category for this fraction applies automatically.
  const category = limits?.standardGrading ?? gradingCategoriesFor(d, D)[0];
  return category ? standardEnvelope(category, d, D) : [];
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

/**
 * Default MB upper limit (g/kg). ⚠️ Set by the owner, NOT from a TS standard (the standards give no fixed number:
 * TS 706 Ek D leaves it to local requirements) - owner to confirm. A card's own maxMbValue still wins.
 */
export const DEFAULT_MB_MAX = 1.5;

export function effectiveMbMax(limits: AggregateLimits | null | undefined): number {
  return has(limits?.maxMbValue) ? limits.maxMbValue : DEFAULT_MB_MAX;
}

export function evaluateMethyleneBlue(mbValue: number, limits: AggregateLimits | null | undefined): ConformityResult {
  const max = effectiveMbMax(limits);
  if (mbValue > max) {
    return { conformity: 'nonconforming', failures: [{ kind: 'mb', value: mbValue, max }] };
  }
  return { conformity: 'conforming', failures: [] };
}
