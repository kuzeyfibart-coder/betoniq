import {
  BULK_DENSITY,
  MOISTURE_CONTENT,
  WATER_ABSORPTION,
  calculateBulkDensity,
  calculateMoisture,
  calculateWaterAbsorption,
} from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';

/**
 * The simple mass/volume aggregate tests. One definition feeds the form (live
 * preview), the server action (authoritative calculation) and the result list,
 * so the three can never disagree. Formulas live in @betoniq/calculations.
 */
export type PhysicalSlug = 'water-absorption' | 'moisture' | 'bulk-density';
export type PhysicalCode = 'AGG_WATER_ABSORPTION' | 'AGG_MOISTURE' | 'AGG_BULK_DENSITY';

export type PhysicalField = { key: string; label: MessageKey; unit: 'g' | 'l' | '°C'; optional?: boolean; hint?: MessageKey };
export type PhysicalOutput = { key: string; label: MessageKey; value: number; unit: string; decimals: number; main?: boolean };

export type PhysicalSpec = {
  slug: PhysicalSlug;
  code: PhysicalCode;
  method: { readonly method: string; readonly version: string };
  title: MessageKey;
  text: MessageKey;
  formula: MessageKey;
  fields: PhysicalField[];
  /** Throws CalculationInputError for impossible input. */
  /** `particleDensity`: oven-dry particle density of the same aggregate, when a water-absorption test exists. */
  compute: (v: Record<string, number | null>, particleDensity?: number | null) => { outputs: PhysicalOutput[]; calc: Record<string, number> };
};

const need = (v: Record<string, number | null>, key: string): number => v[key] ?? Number.NaN;

export const PHYSICAL_SPECS: Record<PhysicalSlug, PhysicalSpec> = {
  'water-absorption': {
    slug: 'water-absorption',
    code: 'AGG_WATER_ABSORPTION',
    method: WATER_ABSORPTION,
    title: 'labTests.kind.waterAbsorption.title',
    text: 'labTests.kind.waterAbsorption.text',
    formula: 'labTests.formula.waterAbsorption',
    fields: [
      { key: 'ssd_mass_g', label: 'labTests.f.ssdMass', unit: 'g' },
      { key: 'pyc_sample_water_g', label: 'labTests.f.pycSampleWater', unit: 'g' },
      { key: 'pyc_water_g', label: 'labTests.f.pycWater', unit: 'g' },
      { key: 'dry_mass_g', label: 'labTests.f.dryMass', unit: 'g' },
      { key: 'water_temp_c', label: 'labTests.f.waterTemp', unit: '°C', optional: true, hint: 'labTests.hint.waterTemp' },
    ],
    compute(v) {
      const r = calculateWaterAbsorption({
        ssdMassG: need(v, 'ssd_mass_g'),
        pycnometerSampleWaterG: need(v, 'pyc_sample_water_g'),
        pycnometerWaterG: need(v, 'pyc_water_g'),
        dryMassG: need(v, 'dry_mass_g'),
        ...(v.water_temp_c != null ? { waterTempC: v.water_temp_c } : {}),
      });
      return {
        calc: { ...r },
        outputs: [
          { key: 'waterAbsorptionPct', label: 'labTests.result.waterAbsorption', value: r.waterAbsorptionPct, unit: '%', decimals: 1, main: true },
          { key: 'apparentDensity', label: 'labTests.result.apparentDensity', value: r.apparentDensity, unit: 'Mg/m³', decimals: 2 },
          { key: 'ovenDryDensity', label: 'labTests.result.ovenDryDensity', value: r.ovenDryDensity, unit: 'Mg/m³', decimals: 2 },
          { key: 'ssdDensity', label: 'labTests.result.ssdDensity', value: r.ssdDensity, unit: 'Mg/m³', decimals: 2 },
        ],
      };
    },
  },
  moisture: {
    slug: 'moisture',
    code: 'AGG_MOISTURE',
    method: MOISTURE_CONTENT,
    title: 'labTests.kind.moisture.title',
    text: 'labTests.kind.moisture.text',
    formula: 'labTests.formula.moisture',
    fields: [
      { key: 'wet_mass_g', label: 'labTests.f.wetMass', unit: 'g' },
      { key: 'dry_mass_g', label: 'labTests.f.moistureDryMass', unit: 'g' },
    ],
    compute(v) {
      const r = calculateMoisture({ wetMassG: need(v, 'wet_mass_g'), dryMassG: need(v, 'dry_mass_g') });
      return {
        calc: { ...r },
        outputs: [
          { key: 'moisturePct', label: 'labTests.result.moisture', value: r.moisturePct, unit: '%', decimals: 1, main: true },
          { key: 'waterMassG', label: 'labTests.result.waterMass', value: r.waterMassG, unit: 'g', decimals: 1 },
        ],
      };
    },
  },
  'bulk-density': {
    slug: 'bulk-density',
    code: 'AGG_BULK_DENSITY',
    method: BULK_DENSITY,
    title: 'labTests.kind.bulkDensity.title',
    text: 'labTests.kind.bulkDensity.text',
    formula: 'labTests.formula.bulkDensity',
    fields: [
      { key: 'container_mass_g', label: 'labTests.f.containerMass', unit: 'g' },
      { key: 'filled_mass_g', label: 'labTests.f.filledMass', unit: 'g' },
      { key: 'filled_mass_2_g', label: 'labTests.f.filledMass2', unit: 'g', optional: true, hint: 'labTests.hint.bulkRuns' },
      { key: 'filled_mass_3_g', label: 'labTests.f.filledMass3', unit: 'g', optional: true },
      { key: 'container_volume_l', label: 'labTests.f.containerVolume', unit: 'l' },
    ],
    compute(v, particleDensity) {
      const r = calculateBulkDensity({
        containerMassG: need(v, 'container_mass_g'),
        filledMassG: need(v, 'filled_mass_g'),
        ...(v.filled_mass_2_g != null ? { filledMass2G: v.filled_mass_2_g } : {}),
        ...(v.filled_mass_3_g != null ? { filledMass3G: v.filled_mass_3_g } : {}),
        containerVolumeL: need(v, 'container_volume_l'),
        ...(particleDensity != null ? { particleDensity } : {}),
      });
      const outputs: PhysicalOutput[] = [
        { key: 'bulkDensity', label: 'labTests.result.bulkDensity', value: r.bulkDensity, unit: 'kg/m³', decimals: 0, main: true },
        { key: 'runs', label: 'labTests.result.runs', value: r.runs, unit: '', decimals: 0 },
      ];
      if (r.voidsPct !== undefined) outputs.push({ key: 'voidsPct', label: 'labTests.result.voids', value: r.voidsPct, unit: '%', decimals: 1 });
      return { calc: { ...r }, outputs };
    },
  },
};

export const PHYSICAL_SLUGS = Object.keys(PHYSICAL_SPECS) as PhysicalSlug[];

export function physicalSpecByCode(code: string): PhysicalSpec | null {
  return Object.values(PHYSICAL_SPECS).find((s) => s.code === code) ?? null;
}

/** Rebuilds the outputs of a stored result (calc_results) for display. */
export function physicalOutputs(spec: PhysicalSpec, calc: Record<string, unknown> | null): PhysicalOutput[] {
  if (!calc) return [];
  // Labels/units are static; the stored numbers fill them in.
  const keys: Record<PhysicalSlug, string[]> = {
    'water-absorption': ['waterAbsorptionPct', 'apparentDensity', 'ovenDryDensity', 'ssdDensity'],
    moisture: ['moisturePct', 'waterMassG'],
    'bulk-density': ['bulkDensity', 'runs', 'voidsPct'],
  };
  return keys[spec.slug]
    .filter((k) => typeof calc[k] === 'number')
    .map((k) => ({ ...OUTPUT_META[k]!, key: k, value: calc[k] as number }));
}

const OUTPUT_META: Record<string, Omit<PhysicalOutput, 'key' | 'value'>> = {
  waterAbsorptionPct: { label: 'labTests.result.waterAbsorption', unit: '%', decimals: 1, main: true },
  apparentDensity: { label: 'labTests.result.apparentDensity', unit: 'Mg/m³', decimals: 2 },
  ovenDryDensity: { label: 'labTests.result.ovenDryDensity', unit: 'Mg/m³', decimals: 2 },
  ssdDensity: { label: 'labTests.result.ssdDensity', unit: 'Mg/m³', decimals: 2 },
  moisturePct: { label: 'labTests.result.moisture', unit: '%', decimals: 1, main: true },
  waterMassG: { label: 'labTests.result.waterMass', unit: 'g', decimals: 1 },
  bulkDensity: { label: 'labTests.result.bulkDensity', unit: 'kg/m³', decimals: 0, main: true },
  runs: { label: 'labTests.result.runs', unit: '', decimals: 0 },
  voidsPct: { label: 'labTests.result.voids', unit: '%', decimals: 1 },
};
