/**
 * Conformity against limits the USER entered on the aggregate card
 * (supplier declaration or own specification). Nothing here invents limits:
 * with no limits the result is 'no_limits', never 'conforming'.
 */
import type { SieveResult } from './sieve';

export type SieveLimit = { sizeMm: number; minPassingPct?: number | null; maxPassingPct?: number | null };

export type AggregateLimits = {
  sieve?: SieveLimit[];
  maxFinesPct?: number | null;
  maxMbValue?: number | null;
};

export type Conformity = 'conforming' | 'nonconforming' | 'no_limits';

export type LimitFailure =
  | { kind: 'sieve'; sizeMm: number; value: number; min: number | null; max: number | null }
  | { kind: 'fines'; value: number; max: number }
  | { kind: 'mb'; value: number; max: number };

export type ConformityResult = { conformity: Conformity; failures: LimitFailure[] };

const has = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

export function evaluateSieve(result: SieveResult, limits: AggregateLimits | null | undefined): ConformityResult {
  const failures: LimitFailure[] = [];
  let checked = 0;
  for (const limit of limits?.sieve ?? []) {
    if (!has(limit.minPassingPct) && !has(limit.maxPassingPct)) continue;
    const row = result.rows.find((r) => r.sizeMm === limit.sizeMm);
    if (!row) continue;
    checked += 1;
    const min = has(limit.minPassingPct) ? limit.minPassingPct : null;
    const max = has(limit.maxPassingPct) ? limit.maxPassingPct : null;
    if ((min !== null && row.passingPct < min) || (max !== null && row.passingPct > max)) {
      failures.push({ kind: 'sieve', sizeMm: row.sizeMm, value: row.passingPct, min, max });
    }
  }
  if (has(limits?.maxFinesPct)) {
    checked += 1;
    if (result.finesPct > limits.maxFinesPct) failures.push({ kind: 'fines', value: result.finesPct, max: limits.maxFinesPct });
  }
  if (checked === 0) return { conformity: 'no_limits', failures };
  return { conformity: failures.length ? 'nonconforming' : 'conforming', failures };
}

export function evaluateMethyleneBlue(mbValue: number, limits: AggregateLimits | null | undefined): ConformityResult {
  if (!has(limits?.maxMbValue)) return { conformity: 'no_limits', failures: [] };
  if (mbValue > limits.maxMbValue) {
    return { conformity: 'nonconforming', failures: [{ kind: 'mb', value: mbValue, max: limits.maxMbValue }] };
  }
  return { conformity: 'conforming', failures: [] };
}
