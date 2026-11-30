import { describe, expect, it } from 'vitest';

import { calculateCompressiveStrength, calculateFreshDensity, dueDate, meanStrength, roundSlump } from './index';

describe('compressive strength (TS EN 12390-3)', () => {
  it('150 mm cube, nominal dimensions: 900 kN -> 40.0 MPa', () => {
    const r = calculateCompressiveStrength({ specimenType: 'cube_150', loadKn: 900 });
    expect(r).toEqual({ strengthMpa: 40, areaMm2: 22500, densityKgM3: null, dimensions: 'nominal' });
  });

  it('rounds to 0.1 MPa and computes density to 10 kg/m3', () => {
    // 812.3 kN / 22500 mm2 = 36.10 MPa; 8.1 kg / 0.003375 m3 = 2400 kg/m3
    const r = calculateCompressiveStrength({ specimenType: 'cube_150', loadKn: 812.3, massG: 8100 });
    expect(r.strengthMpa).toBe(36.1);
    expect(r.densityKgM3).toBe(2400);
  });

  it('uses measured sides when given', () => {
    const r = calculateCompressiveStrength({ specimenType: 'cube_150', loadKn: 900, sideAMm: 151, sideBMm: 149 });
    expect(r.areaMm2).toBe(22499);
    expect(r.dimensions).toBe('measured');
  });

  it('cylinder 150x300: 600 kN -> 34.0 MPa', () => {
    const r = calculateCompressiveStrength({ specimenType: 'cylinder_150x300', loadKn: 600 });
    expect(r.areaMm2).toBe(17671);
    expect(r.strengthMpa).toBe(34);
  });

  it('rejects impossible input', () => {
    expect(() => calculateCompressiveStrength({ specimenType: 'cube_150', loadKn: 0 })).toThrow('load');
    expect(() => calculateCompressiveStrength({ specimenType: 'cube_150', loadKn: 100, sideAMm: -1 })).toThrow('dimension');
  });

  it('mean of a set', () => {
    expect(meanStrength([36.1, 37.4, 35.9])).toBe(36.5);
    expect(meanStrength([])).toBeNull();
  });
});

describe('fresh concrete', () => {
  it('fresh density (TS EN 12350-6) to 10 kg/m3', () => {
    expect(calculateFreshDensity({ containerMassKg: 4.2, filledMassKg: 24.1, containerVolumeM3: 0.008 })).toBe(2490);
    expect(() => calculateFreshDensity({ containerMassKg: 5, filledMassKg: 4, containerVolumeM3: 0.008 })).toThrow('mass');
  });

  it('slump to the nearest 10 mm', () => {
    expect(roundSlump(124)).toBe(120);
    expect(roundSlump(125)).toBe(130);
  });

  it('due date = sampling date + age', () => {
    expect(dueDate('2026-11-01T09:00:00Z', 7).toISOString().slice(0, 10)).toBe('2026-11-08');
    expect(dueDate('2026-11-01T09:00:00Z', 28).toISOString().slice(0, 10)).toBe('2026-11-29');
  });
});
