import type { MessageKey } from '@betoniq/shared';
import { z } from 'zod';

import { msg } from './messages';

export const AGGREGATE_TYPES = ['natural_sand', 'crushed_sand', 'crushed_stone', 'gravel', 'filler', 'other'] as const;
export type AggregateType = (typeof AGGREGATE_TYPES)[number];

/** "1,5" / "1.5" / " 2 " -> number; "" -> undefined. */
function toNumber(v: unknown): unknown {
  if (typeof v !== 'string') return v;
  const s = v.trim().replace(',', '.');
  if (s === '') return undefined;
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : Number.NaN;
}

type Range = { min?: number; max?: number; gt?: number };

function numberSchema(field: MessageKey, range: Range) {
  let s = z.number({ error: msg('aggregate.v.number', { field }) });
  if (range.gt !== undefined) s = s.gt(range.gt, { error: msg('aggregate.v.positive', { field }) });
  if (range.min !== undefined && range.max !== undefined) {
    const e = msg('aggregate.v.range', { field, min: range.min, max: range.max });
    s = s.min(range.min, { error: e }).max(range.max, { error: e });
  } else if (range.min !== undefined) {
    s = s.min(range.min, { error: msg('aggregate.v.min', { field, min: range.min }) });
  }
  return s;
}

/** Required decimal number (accepts a comma). */
export const decimal = (field: MessageKey, range: Range = {}) =>
  z.preprocess(toNumber, numberSchema(field, range).optional()).refine((v) => v !== undefined, {
    error: msg('aggregate.v.required', { field }),
  }) as unknown as z.ZodType<number>;

/** Optional decimal number: empty -> null. */
export const optionalDecimal = (field: MessageKey, range: Range = {}) =>
  z.preprocess(toNumber, numberSchema(field, range).optional()).transform((v) => v ?? null);

const optionalText = (max: number, field: MessageKey) =>
  z
    .string()
    .trim()
    .max(max, { error: msg('validation.textMax', { field, max }) })
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

const uuid = z.uuid({ error: msg('validation.invalidId') });

export const aggregateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, { error: msg('validation.textMin', { field: 'aggregate.f.name', min: 2 }) })
      .max(200, { error: msg('validation.textMax', { field: 'aggregate.f.name', max: 200 }) }),
    supplier_name: optionalText(200, 'aggregate.f.supplier'),
    quarry_location: optionalText(300, 'aggregate.f.quarry'),
    material_type: z.enum(AGGREGATE_TYPES, { error: msg('aggregate.v.type') }),
    size_lower: optionalDecimal('aggregate.f.sizeLower', { min: 0, max: 125 }),
    size_upper: optionalDecimal('aggregate.f.sizeUpper', { min: 0, max: 125 }),
    plant_id: z
      .string()
      .transform((v) => (v === '' ? null : v))
      .pipe(uuid.nullable())
      .optional(),
    test_interval_days: optionalDecimal('aggregate.f.interval', { min: 1, max: 365 }).refine(
      (v) => v === null || Number.isInteger(v),
      { error: msg('aggregate.v.integer', { field: 'aggregate.f.interval' }) },
    ),
    notes: optionalText(2000, 'aggregate.f.notes'),
  })
  .superRefine((v, ctx) => {
    const both = v.size_lower !== null && v.size_upper !== null;
    if ((v.size_lower === null) !== (v.size_upper === null) || (both && v.size_lower! >= v.size_upper!)) {
      ctx.addIssue({ code: 'custom', path: ['size_upper'], message: msg('aggregate.v.sizeFraction') });
    }
  })
  .transform(({ size_lower, size_upper, ...rest }) => ({
    ...rest,
    size_fraction: size_lower !== null && size_upper !== null ? `${size_lower}-${size_upper}` : null,
  }));
export type AggregateInput = z.infer<typeof aggregateSchema>;

/** "0-4" -> { lower: 0, upper: 4 } */
export function parseSizeFraction(value: string | null | undefined): { lower: number; upper: number } | null {
  const m = value ? /^([0-9.]+)-([0-9.]+)$/.exec(value) : null;
  return m ? { lower: Number(m[1]), upper: Number(m[2]) } : null;
}

const pct = (field: MessageKey) => optionalDecimal(field, { min: 0, max: 100 });

export const sieveLimitRowSchema = z
  .object({ sizeMm: z.number().positive(), minPassingPct: pct('aggregate.f.minPassing'), maxPassingPct: pct('aggregate.f.maxPassing') })
  .refine((r) => r.minPassingPct === null || r.maxPassingPct === null || r.minPassingPct <= r.maxPassingPct, {
    error: msg('aggregate.v.minAboveMax'),
  });

const GRADING = ['GF85', 'GC85/20', 'GC80/20', 'GC90/15', 'GNG90', 'GA90', 'GA85', 'TS802_PUMP_SAND'] as const;
const FINES = ['f1.5', 'f4', 'f3', 'f10', 'f16'] as const;
const emptyToNull = (v: unknown) => (v === '' || v === undefined ? null : v);

export const limitsSchema = z.object({
  standardGrading: z.preprocess(emptyToNull, z.enum(GRADING).nullable()),
  standardFines: z.preprocess(emptyToNull, z.enum(FINES).nullable()),
  sieve: z.array(sieveLimitRowSchema).max(30),
  maxFinesPct: pct('aggregate.f.maxFines'),
  maxMbValue: optionalDecimal('aggregate.f.maxMb', { min: 0, max: 100 }),
});
export type LimitsInput = z.infer<typeof limitsSchema>;

const testDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: msg('aggregate.v.date') })
  .refine((v) => !Number.isNaN(Date.parse(v)) && Date.parse(v) <= Date.now() + 86_400_000, { error: msg('aggregate.v.date') });

/** Optional equipment: "" -> null, otherwise a uuid. */
export const deviceIdField = z.preprocess((v) => (v === '' || v === undefined ? null : v), z.uuid({ error: msg('equipment.v.device') }).nullable());

const testCommon = {
  aggregate_id: z.uuid({ error: msg('aggregate.v.selectAggregate') }),
  device_id: deviceIdField,
  tested_on: testDate,
  sample_ref: optionalText(60, 'aggregate.f.sampleRef'),
  notes: optionalText(2000, 'aggregate.f.notes'),
  final: z.boolean(),
};

export const sieveTestSchema = z.object({
  ...testCommon,
  dry_mass_g: decimal('aggregate.f.dryMass', { gt: 0 }),
  washed_dry_mass_g: decimal('aggregate.f.washedMass', { gt: 0 }),
  pan_mass_g: decimal('aggregate.f.panMass', { min: 0 }),
  retained: z
    .array(z.object({ sizeMm: z.number().positive(), massG: decimal('aggregate.f.retained', { min: 0 }) }))
    .min(1, { error: msg('aggregate.v.noSieves') })
    .max(30),
});
export type SieveTestInput = z.infer<typeof sieveTestSchema>;

export const methyleneBlueTestSchema = z.object({
  ...testCommon,
  sample_mass_g: decimal('aggregate.f.sampleMass', { gt: 0 }),
  dye_volume_ml: decimal('aggregate.f.dyeVolume', { min: 0 }),
});
export type MethyleneBlueTestInput = z.infer<typeof methyleneBlueTestSchema>;

/** Field of a simple mass/volume test: form key, label and whether it may stay empty. */
export type PhysicalField = { key: string; label: MessageKey; optional?: boolean };

/** Schema for the simple physical tests (water absorption, moisture, bulk density). */
export function physicalTestSchema(fields: readonly PhysicalField[]) {
  const shape: Record<string, z.ZodType> = { ...testCommon };
  for (const f of fields) {
    shape[f.key] = f.optional ? optionalDecimal(f.label, { gt: 0 }) : decimal(f.label, { gt: 0 });
  }
  return z.object(shape);
}

export const invalidateTestSchema = z.object({
  id: uuid,
  reason: z
    .string()
    .trim()
    .min(3, { error: msg('validation.textMin', { field: 'fields.reason', min: 3 }) })
    .max(500, { error: msg('validation.textMax', { field: 'fields.reason', max: 500 }) }),
});
