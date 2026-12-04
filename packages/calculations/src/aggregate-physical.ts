/**
 * Physical aggregate tests with simple mass/volume measurements
 * (TS EN 1097-6 / 1097-5 / 1097-3). Formulas and rounding were checked against
 * the owner's copies of the standards on 2026-12-04; standard text is not copied.
 * Rounding: particle densities 0.01 Mg/m³, water absorption and moisture 0.1 %,
 * bulk density 0.01 Mg/m³ (= 10 kg/m³).
 */
import { CalculationInputError } from './sieve';
import { round } from './util';

export const WATER_ABSORPTION = { method: 'water_absorption', version: '1.1.0' } as const;
export const MOISTURE_CONTENT = { method: 'moisture_content', version: '1.1.0' } as const;
export const BULK_DENSITY = { method: 'bulk_density', version: '1.1.0' } as const;

/** Density of water (Mg/m³) used when no temperature is entered; the table value at 23 °C. */
export const DEFAULT_WATER_DENSITY = 0.9975;

/** Density of water (Mg/m³) by temperature, 5 °C … 30 °C in 1 °C steps (TS EN 1097-6 water density table). */
const WATER_DENSITY_5_TO_30 = [
  1.0, 0.9999, 0.9999, 0.9998, 0.9998, 0.9997, 0.9996, 0.9995, 0.9994, 0.9992, 0.9991, 0.9989, 0.9988, 0.9986, 0.9984, 0.9982, 0.998,
  0.9978, 0.9975, 0.9973, 0.997, 0.9968, 0.9965, 0.9962, 0.9959, 0.9956,
] as const;

/** Water density at `tempC` (linear between table rows); only 5-30 °C is covered. */
export function waterDensityAtTemperature(tempC: number): number {
  if (!Number.isFinite(tempC) || tempC < 5 || tempC > 30) throw new CalculationInputError('waterTemperature');
  const lo = Math.floor(tempC);
  const hi = Math.min(30, lo + 1);
  const a = WATER_DENSITY_5_TO_30[lo - 5]!;
  const b = WATER_DENSITY_5_TO_30[hi - 5]!;
  return a + (b - a) * (tempC - lo);
}

const positive = (v: number, code: string) => {
  if (!Number.isFinite(v) || v <= 0) throw new CalculationInputError(code);
};

// ---------------------------------------------------------------------------
// Water absorption and particle density (pycnometer method)
// ---------------------------------------------------------------------------
export type WaterAbsorptionInput = {
  /** M1 - saturated surface-dry mass in air (g) */
  ssdMassG: number;
  /** M2 - pycnometer + saturated sample + water (g) */
  pycnometerSampleWaterG: number;
  /** M3 - pycnometer + water only (g) */
  pycnometerWaterG: number;
  /** M4 - oven-dry mass (g) */
  dryMassG: number;
  /** Density of water at test temperature (Mg/m³); wins over `waterTempC` */
  waterDensity?: number;
  /** Water temperature (°C, 5-30); used when `waterDensity` is not given */
  waterTempC?: number;
};

export type WaterAbsorptionResult = {
  /** WA24 = (M1 − M4) / M4 × 100, % */
  waterAbsorptionPct: number;
  /** Apparent particle density, Mg/m³ */
  apparentDensity: number;
  /** Oven-dried particle density, Mg/m³ */
  ovenDryDensity: number;
  /** Saturated surface-dried particle density, Mg/m³ */
  ssdDensity: number;
};

export function calculateWaterAbsorption(input: WaterAbsorptionInput): WaterAbsorptionResult {
  const { ssdMassG: m1, pycnometerSampleWaterG: m2, pycnometerWaterG: m3, dryMassG: m4 } = input;
  const rw = input.waterDensity ?? (input.waterTempC !== undefined ? waterDensityAtTemperature(input.waterTempC) : DEFAULT_WATER_DENSITY);
  positive(m1, 'ssdMass');
  positive(m4, 'dryMass');
  positive(m2, 'pycnometerSampleWater');
  positive(m3, 'pycnometerWater');
  positive(rw, 'waterDensity');
  if (m1 < m4) throw new CalculationInputError('ssdBelowDry');
  // M2 − M3 is the mass of water displaced by the sample's solid volume + pores' water.
  const diff = m2 - m3;
  const ssdVolume = m1 - diff; // volume of the saturated particles (g of water)
  const solidVolume = m4 - diff; // volume of the solid material (g of water)
  if (ssdVolume <= 0 || solidVolume <= 0) throw new CalculationInputError('pycnometerVolume');
  return {
    waterAbsorptionPct: round(((m1 - m4) / m4) * 100, 1),
    apparentDensity: round((m4 / solidVolume) * rw, 2),
    ovenDryDensity: round((m4 / ssdVolume) * rw, 2),
    ssdDensity: round((m1 / ssdVolume) * rw, 2),
  };
}

// ---------------------------------------------------------------------------
// Moisture content
// ---------------------------------------------------------------------------
export type MoistureInput = {
  /** Mass as received (g) */
  wetMassG: number;
  /** Oven-dry mass (g) */
  dryMassG: number;
};

export type MoistureResult = { moisturePct: number; waterMassG: number };

/** w = (M_wet − M_dry) / M_dry × 100 */
export function calculateMoisture(input: MoistureInput): MoistureResult {
  positive(input.wetMassG, 'wetMass');
  positive(input.dryMassG, 'dryMass');
  if (input.wetMassG < input.dryMassG) throw new CalculationInputError('wetBelowDry');
  const water = input.wetMassG - input.dryMassG;
  return { moisturePct: round((water / input.dryMassG) * 100, 1), waterMassG: round(water, 2) };
}

// ---------------------------------------------------------------------------
// Bulk density
// ---------------------------------------------------------------------------
export type BulkDensityInput = {
  /** Empty container mass (g) */
  containerMassG: number;
  /** Container + aggregate mass (g) */
  filledMassG: number;
  /** Container volume (litres) */
  containerVolumeL: number;
};

export type BulkDensityResult = { bulkDensity: number };

/** ρb = (M2 − M1) / V in Mg/m³, rounded to 0.01 Mg/m³; reported here in kg/m³ (g per litre). */
export function calculateBulkDensity(input: BulkDensityInput): BulkDensityResult {
  positive(input.containerMassG, 'containerMass');
  positive(input.filledMassG, 'filledMass');
  positive(input.containerVolumeL, 'containerVolume');
  if (input.filledMassG <= input.containerMassG) throw new CalculationInputError('filledBelowEmpty');
  return { bulkDensity: round((input.filledMassG - input.containerMassG) / input.containerVolumeL / 10, 0) * 10 };
}
