import { describe, expect, it } from 'vitest';

import {
  CalculationInputError,
  calculateMethyleneBlue,
  calculateSieveAnalysis,
  defaultSieveSet,
  evaluateMethyleneBlue,
  evaluateSieve,
  round,
  nearestR20,
  gradingCategoriesFor,
  finesCategoriesFor,
  standardEnvelope,
  evaluateSieveStandard,
  combineConformity,
} from './index';

// Hand-calculated example (0/4 sand):
// M1 = 1000 g, M2 = 900 g, pan = 8 g, retained 0/50/200/200/150/150/100/40 g
const SAND = {
  dryMassG: 1000,
  washedDryMassG: 900,
  panMassG: 8,
  retained: [
    { sizeMm: 0.063, massG: 40 },
    { sizeMm: 0.125, massG: 100 },
    { sizeMm: 0.25, massG: 150 },
    { sizeMm: 0.5, massG: 150 },
    { sizeMm: 1, massG: 200 },
    { sizeMm: 2, massG: 200 },
    { sizeMm: 4, massG: 50 },
    { sizeMm: 8, massG: 0 },
  ],
};

describe('sieve analysis', () => {
  it('computes retained, cumulative and passing percentages (largest sieve first)', () => {
    const r = calculateSieveAnalysis(SAND);
    expect(r.rows.map((x) => x.sizeMm)).toEqual([8, 4, 2, 1, 0.5, 0.25, 0.125, 0.063]);
    expect(r.rows.map((x) => x.retainedPct)).toEqual([0, 5, 20, 20, 15, 15, 10, 4]);
    expect(r.rows.map((x) => x.cumulativeRetainedPct)).toEqual([0, 5, 25, 45, 60, 75, 85, 89]);
    expect(r.rows.map((x) => x.passingPct)).toEqual([100, 95, 75, 55, 40, 25, 15, 11]);
  });

  it('computes fines content and the mass balance', () => {
    const r = calculateSieveAnalysis(SAND);
    expect(r.finesPct).toBe(10.8); // (1000 − 900 + 8) / 1000 × 100
    expect(r.totalRetainedG).toBe(890);
    expect(r.massBalancePct).toBe(0.22); // (900 − 898) / 900 × 100
    expect(r.massBalanceWarning).toBe(false);
  });

  it('flags a large mass balance difference', () => {
    const r = calculateSieveAnalysis({ ...SAND, panMassG: 0, washedDryMassG: 950 });
    expect(r.massBalanceWarning).toBe(true);
  });

  it('rejects impossible input', () => {
    expect(() => calculateSieveAnalysis({ ...SAND, dryMassG: 0 })).toThrow(CalculationInputError);
    expect(() => calculateSieveAnalysis({ ...SAND, washedDryMassG: 1200 })).toThrow('washedAboveDry');
    expect(() => calculateSieveAnalysis({ ...SAND, retained: [] })).toThrow('noSieves');
    expect(() =>
      calculateSieveAnalysis({ ...SAND, retained: [{ sizeMm: 4, massG: 1 }, { sizeMm: 4, massG: 2 }] }),
    ).toThrow('duplicateSieve');
    expect(() => calculateSieveAnalysis({ ...SAND, retained: [{ sizeMm: 4, massG: -1 }] })).toThrow('retainedMass');
  });

  it('suggests sieves up to 2·D', () => {
    expect(defaultSieveSet(4)).toEqual([0.063, 0.125, 0.25, 0.5, 1, 2, 4, 5.6, 8]);
    expect(defaultSieveSet(22.4).at(-1)).toBe(45);
    expect(defaultSieveSet(null).at(-1)).toBe(63);
  });
});

describe('methylene blue', () => {
  it('MB = V1 / M1 × 10', () => {
    expect(calculateMethyleneBlue({ sampleMassG: 200, dyeVolumeMl: 30 }).mbValue).toBe(1.5);
    expect(calculateMethyleneBlue({ sampleMassG: 205.3, dyeVolumeMl: 25 }).mbValue).toBe(1.22);
  });

  it('rejects impossible input', () => {
    expect(() => calculateMethyleneBlue({ sampleMassG: 0, dyeVolumeMl: 10 })).toThrow('sampleMass');
    expect(() => calculateMethyleneBlue({ sampleMassG: 200, dyeVolumeMl: -1 })).toThrow('dyeVolume');
  });
});

describe('conformity against user limits', () => {
  const result = calculateSieveAnalysis(SAND);

  it('without limits the answer is "no_limits", never "conforming"', () => {
    expect(evaluateSieve(result, null).conformity).toBe('no_limits');
    expect(evaluateSieve(result, { sieve: [{ sizeMm: 2, minPassingPct: null, maxPassingPct: null }] }).conformity).toBe('no_limits');
  });

  it('MB uses the default upper limit 1.5 when the card has none', () => {
    expect(evaluateMethyleneBlue(1.5, {}).conformity).toBe('conforming');
    expect(evaluateMethyleneBlue(1.6, {}).failures).toEqual([{ kind: 'mb', value: 1.6, max: 1.5 }]);
  });

  it('checks the grading envelope and fines', () => {
    const ok = evaluateSieve(result, {
      sieve: [
        { sizeMm: 4, minPassingPct: 85, maxPassingPct: 100 },
        { sizeMm: 1, minPassingPct: 45, maxPassingPct: 70 },
      ],
      maxFinesPct: 16,
    });
    expect(ok).toEqual({ conformity: 'conforming', failures: [] });

    const bad = evaluateSieve(result, {
      sieve: [{ sizeMm: 1, minPassingPct: 60, maxPassingPct: 80 }],
      maxFinesPct: 10,
    });
    expect(bad.conformity).toBe('nonconforming');
    expect(bad.failures).toEqual([
      { kind: 'sieve', sizeMm: 1, value: 55, min: 60, max: 80 },
      { kind: 'fines', value: 10.8, max: 10 },
    ]);
  });

  it('checks the MB limit', () => {
    expect(evaluateMethyleneBlue(1.5, { maxMbValue: 2 }).conformity).toBe('conforming');
    expect(evaluateMethyleneBlue(2.1, { maxMbValue: 2 }).failures).toEqual([{ kind: 'mb', value: 2.1, max: 2 }]);
  });
});

describe('round', () => {
  it('rounds half away from zero', () => {
    expect(round(1.005, 2)).toBe(1.01);
    expect(round(-2.5, 0)).toBe(-3);
  });
});

describe('standard reference limits (owner to verify, docs/STANDARDS.md)', () => {
  it('rounds to the nearest R 20 sieve', () => {
    expect(nearestR20(5.6)).toBe(5.6);
    expect(nearestR20(15.68)).toBe(16); // 1.4 × 11.2
    expect(nearestR20(44.8)).toBe(45); // 2 × 22.4
    expect(nearestR20(31.36)).toBe(31.5); // 1.4 × 22.4
  });

  it('offers the categories that apply to the fraction', () => {
    expect(gradingCategoriesFor(0, 4)).toEqual(['GF85', 'TS802_PUMP_SAND']);
    expect(gradingCategoriesFor(4, 11.2)).toEqual(['GC85/20', 'GC80/20']);
    expect(gradingCategoriesFor(11.2, 22.4)).toEqual(['GC85/20', 'GC80/20']);
    expect(gradingCategoriesFor(4, 22.4)).toEqual(['GC90/15']);
    expect(gradingCategoriesFor(0, 8)).toContain('GNG90');
    expect(finesCategoriesFor(0)).toEqual(['f3', 'f10', 'f16']);
    expect(finesCategoriesFor(4)).toEqual(['f1.5', 'f4']);
  });

  it('builds the 0/4 GF85 envelope at 2D, 1.4D and D', () => {
    expect(standardEnvelope('GF85', 0, 4)).toEqual([
      { sizeMm: 8, min: 100, max: 100 },
      { sizeMm: 5.6, min: 95, max: 100 },
      { sizeMm: 4, min: 85, max: 100 },
    ]);
  });

  it('builds a coarse envelope with d and d/2', () => {
    expect(standardEnvelope('GC85/20', 11.2, 22.4)).toEqual([
      { sizeMm: 45, min: 100, max: 100 },
      { sizeMm: 31.5, min: 98, max: 100 },
      { sizeMm: 22.4, min: 85, max: 100 },
      { sizeMm: 11.2, min: 0, max: 20 },
      { sizeMm: 5.6, min: 0, max: 5 },
    ]);
  });

  it('adds the mid-size sieve for wide coarse fractions', () => {
    const env = standardEnvelope('GC90/15', 4, 22.4);
    expect(env).toContainEqual({ sizeMm: 11.2, min: 25, max: 70 }); // D/d ≥ 4 → D/2
  });

  it('returns nothing for a category that does not fit the fraction', () => {
    expect(standardEnvelope('GF85', 4, 11.2)).toEqual([]);
  });

  it('evaluates the standard and own envelopes separately', () => {
    const r = calculateSieveAnalysis({
      ...SAND,
      retained: [...SAND.retained, { sizeMm: 5.6, massG: 0 }],
    });
    const limits = { standardGrading: 'GF85' as const, standardFines: 'f10' as const, sieve: [{ sizeMm: 1, minPassingPct: 60, maxPassingPct: 80 }] };
    const std = evaluateSieveStandard(r, limits, 0, 4);
    expect(std.conformity).toBe('nonconforming'); // fines 10.8 > f10
    expect(std.failures).toEqual([{ kind: 'fines', value: 10.8, max: 10 }]);
    const own = evaluateSieve(r, limits);
    expect(own.failures).toEqual([{ kind: 'sieve', sizeMm: 1, value: 55, min: 60, max: 80 }]);
    expect(combineConformity(std, own)).toBe('nonconforming');
    expect(combineConformity({ conformity: 'no_limits', failures: [] }, { conformity: 'conforming', failures: [] })).toBe('conforming');
  });

  it('reports limit sieves missing from the test', () => {
    const r = calculateSieveAnalysis(SAND); // no 5.6 sieve
    expect(evaluateSieveStandard(r, { standardGrading: 'GF85' }, 0, 4).unchecked).toEqual([5.6]);
  });
});
