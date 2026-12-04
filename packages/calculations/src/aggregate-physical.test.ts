import { describe, expect, it } from 'vitest';

import { calculateBulkDensity, calculateMoisture, calculateWaterAbsorption } from './aggregate-physical';
import { CalculationInputError } from './sieve';

describe('calculateWaterAbsorption', () => {
  // M1 = 1025 g (SSD), M4 = 1000 g (dry), M2 − M3 = 635 g, water density 1.000
  const base = { ssdMassG: 1025, dryMassG: 1000, pycnometerSampleWaterG: 2135, pycnometerWaterG: 1500, waterDensity: 1 };

  it('reference example: absorption 2.5 %, densities from the displaced volume', () => {
    const r = calculateWaterAbsorption(base);
    expect(r.waterAbsorptionPct).toBe(2.5);
    expect(r.apparentDensity).toBeCloseTo(1000 / (1000 - 635), 3); // 2.740
    expect(r.ovenDryDensity).toBeCloseTo(1000 / (1025 - 635), 3); // 2.564
    expect(r.ssdDensity).toBeCloseTo(1025 / (1025 - 635), 3); // 2.628
  });

  it('densities scale with the density of water; default is 0.9975', () => {
    const r = calculateWaterAbsorption({ ...base, waterDensity: undefined });
    expect(r.apparentDensity).toBeCloseTo((1000 / 365) * 0.9975, 3);
  });

  it('rejects impossible inputs', () => {
    expect(() => calculateWaterAbsorption({ ...base, ssdMassG: 990 })).toThrow(CalculationInputError);
    expect(() => calculateWaterAbsorption({ ...base, dryMassG: 0 })).toThrow(CalculationInputError);
    // displaced water larger than the sample: no positive volume
    expect(() => calculateWaterAbsorption({ ...base, pycnometerSampleWaterG: 3000 })).toThrow(/pycnometerVolume/);
  });
});

describe('calculateMoisture', () => {
  it('reference example: 1050 g wet, 1000 g dry → 5 %', () => {
    expect(calculateMoisture({ wetMassG: 1050, dryMassG: 1000 })).toEqual({ moisturePct: 5, waterMassG: 50 });
  });
  it('dry aggregate has 0 % moisture', () => {
    expect(calculateMoisture({ wetMassG: 800, dryMassG: 800 }).moisturePct).toBe(0);
  });
  it('rejects wet mass below dry mass and non-positive masses', () => {
    expect(() => calculateMoisture({ wetMassG: 900, dryMassG: 1000 })).toThrow(/wetBelowDry/);
    expect(() => calculateMoisture({ wetMassG: 0, dryMassG: 0 })).toThrow(CalculationInputError);
  });
});

describe('calculateBulkDensity', () => {
  it('reference example: 15 l container, 6 kg → 25.5 kg total gives 1300 kg/m³', () => {
    expect(calculateBulkDensity({ containerMassG: 6000, filledMassG: 25500, containerVolumeL: 15 })).toEqual({ bulkDensity: 1300 });
  });
  it('rejects a filled mass not above the empty container and a zero volume', () => {
    expect(() => calculateBulkDensity({ containerMassG: 6000, filledMassG: 6000, containerVolumeL: 15 })).toThrow(/filledBelowEmpty/);
    expect(() => calculateBulkDensity({ containerMassG: 6000, filledMassG: 9000, containerVolumeL: 0 })).toThrow(/containerVolume/);
  });
});
