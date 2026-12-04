import { describe, expect, it } from 'vitest';

import { calculateBulkDensity, calculateMoisture, calculateWaterAbsorption, waterDensityAtTemperature } from './aggregate-physical';
import { CalculationInputError } from './sieve';

describe('calculateWaterAbsorption', () => {
  // M1 = 1025 g (SSD), M4 = 1000 g (dry), M2 − M3 = 635 g, water density 1.000
  const base = { ssdMassG: 1025, dryMassG: 1000, pycnometerSampleWaterG: 2135, pycnometerWaterG: 1500, waterDensity: 1 };

  it('reference example: absorption 2.5 %, densities from the displaced volume', () => {
    const r = calculateWaterAbsorption(base);
    expect(r.waterAbsorptionPct).toBe(2.5);
    expect(r.apparentDensity).toBe(2.74);
    expect(r.ovenDryDensity).toBe(2.56);
    expect(r.ssdDensity).toBe(2.63);
  });

  it('densities scale with the density of water; default is 0.9975', () => {
    const r = calculateWaterAbsorption({ ...base, waterDensity: undefined });
    expect(r.apparentDensity).toBe(2.73);
  });

  it('uses the water density of the entered temperature (23 °C = 0.9975, 20 °C = 0.9982)', () => {
    expect(waterDensityAtTemperature(23)).toBe(0.9975);
    expect(waterDensityAtTemperature(20)).toBe(0.9982);
    expect(waterDensityAtTemperature(22.5)).toBeCloseTo(0.99765, 5);
    expect(() => waterDensityAtTemperature(35)).toThrow(/waterTemperature/);
    const r = calculateWaterAbsorption({ ...base, waterDensity: undefined, waterTempC: 20 });
    expect(r.apparentDensity).toBe(2.73); // 2.7397 × 0.9982
  });

  it('rounds absorption to 0.1 %', () => {
    expect(calculateWaterAbsorption({ ...base, ssdMassG: 1026.4 }).waterAbsorptionPct).toBe(2.6);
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
  it('rounds to 0.1 %', () => {
    expect(calculateMoisture({ wetMassG: 1052.6, dryMassG: 1000 }).moisturePct).toBe(5.3);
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
    expect(calculateBulkDensity({ containerMassG: 6000, filledMassG: 25500, containerVolumeL: 15 })).toEqual({ bulkDensity: 1300, runs: 1 });
  });
  it('rejects a filled mass not above the empty container and a zero volume', () => {
    expect(calculateBulkDensity({ containerMassG: 6000, filledMassG: 25000, containerVolumeL: 15 }).bulkDensity).toBe(1270);
    expect(() => calculateBulkDensity({ containerMassG: 6000, filledMassG: 6000, containerVolumeL: 15 })).toThrow(/filledBelowEmpty/);
    expect(() => calculateBulkDensity({ containerMassG: 6000, filledMassG: 9000, containerVolumeL: 0 })).toThrow(/containerVolume/);
  });
});

describe('calculateBulkDensity - three determinations and voids', () => {
  const base = { containerMassG: 6000, containerVolumeL: 15 };
  it('averages up to three determinations (rounded to 0.01 Mg/m³)', () => {
    // 1.30, 1.31, 1.29 Mg/m³ -> mean 1.30
    const r = calculateBulkDensity({ ...base, filledMassG: 25500, filledMass2G: 25650, filledMass3G: 25350 });
    expect(r).toEqual({ bulkDensity: 1300, runs: 3 });
  });
  it('a single determination still works and reports runs = 1', () => {
    expect(calculateBulkDensity({ ...base, filledMassG: 25500 })).toEqual({ bulkDensity: 1300, runs: 1 });
  });
  it('void percentage from the oven-dry particle density: (2.60 − 1.30) / 2.60 = 50 %', () => {
    const r = calculateBulkDensity({ ...base, filledMassG: 25500, particleDensity: 2.6 });
    expect(r.voidsPct).toBe(50);
    expect(r.particleDensity).toBe(2.6);
  });
  it('no voids when the particle density is missing or not above the bulk density', () => {
    expect(calculateBulkDensity({ ...base, filledMassG: 25500 }).voidsPct).toBeUndefined();
    expect(calculateBulkDensity({ ...base, filledMassG: 25500, particleDensity: 1.2 }).voidsPct).toBeUndefined();
  });
  it('rejects a later determination that is not above the empty container', () => {
    expect(() => calculateBulkDensity({ ...base, filledMassG: 25500, filledMass2G: 5000 })).toThrow(/filledBelowEmpty/);
  });
});
