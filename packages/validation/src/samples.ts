import { z } from 'zod';

import { decimal, deviceIdField, optionalDecimal } from './aggregate';
import { msg } from './messages';

/** Consistency classes of TS EN 206 Çizelge 3-6: slump S, flow F, slump-flow SF, compactability C. */
export const CONSISTENCY_CLASS_VALUES = [
  'S1', 'S2', 'S3', 'S4', 'S5', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'SF1', 'SF2', 'SF3', 'C0', 'C1', 'C2', 'C3',
] as const;

export const CONCRETE_CLASSES = [
  'C8/10', 'C12/15', 'C16/20', 'C20/25', 'C25/30', 'C30/37', 'C35/45', 'C40/50', 'C45/55', 'C50/60', 'C55/67', 'C60/75',
] as const;

export const SPECIMEN_TYPE_VALUES = ['cube_150', 'cube_100', 'cylinder_150x300', 'cylinder_100x200'] as const;
export const CURING_METHODS = ['water_tank', 'moist_room', 'field', 'other'] as const;

const optionalText = (max: number, field: Parameters<typeof msg>[0]) =>
  z
    .string()
    .trim()
    .max(max, { error: msg('validation.textMax', { field, max }) })
    .transform((v) => (v === '' ? null : v));

const dateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, { error: msg('samples.v.dateTime') })
  .refine((v) => !Number.isNaN(Date.parse(v)) && Date.parse(v) <= Date.now() + 86_400_000, { error: msg('samples.v.dateTime') });

export const specimenPlanRowSchema = z.object({
  count: decimal('samples.f.count', { min: 1, max: 12 }).refine((v) => Number.isInteger(v), {
    error: msg('aggregate.v.integer', { field: 'samples.f.count' }),
  }),
  type: z.enum(SPECIMEN_TYPE_VALUES, { error: msg('samples.v.specimenType') }),
  age: decimal('samples.f.age', { min: 1, max: 365 }).refine((v) => Number.isInteger(v), {
    error: msg('aggregate.v.integer', { field: 'samples.f.age' }),
  }),
  curing: z.enum(CURING_METHODS).default('water_tank'),
});

export const sampleSchema = z.object({
  delivery_id: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.uuid({ error: msg('validation.invalidId') }).nullable()),
  sampled_at: dateTime,
  plant_id: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.uuid({ error: msg('validation.invalidId') }).nullable()),
  concrete_class: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.enum(CONCRETE_CLASSES, { error: msg('samples.v.concreteClass') }).nullable()),
  customer_name: optionalText(300, 'samples.f.customer'),
  site_name: optionalText(300, 'samples.f.site'),
  delivery_note_no: optionalText(60, 'samples.f.deliveryNote'),
  truck_plate: optionalText(20, 'samples.f.truckPlate'),
  truck_departure_time: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: msg('samples.v.time') }).nullable()),
  truck_arrival_time: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: msg('samples.v.time') }).nullable()),
  consistency_class: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.enum(CONSISTENCY_CLASS_VALUES, { error: msg('samples.v.consistency') }).nullable()),
  structural_element: optionalText(200, 'samples.f.element'),
  sampling_location: optionalText(300, 'samples.f.location'),
  notes: optionalText(2000, 'aggregate.f.notes'),
  slump_mm: optionalDecimal('samples.f.slump', { min: 0, max: 300 }),
  flow_mm: optionalDecimal('samples.f.flow', { min: 0, max: 1000 }),
  concrete_temp_c: optionalDecimal('samples.f.concreteTemp', { min: -10, max: 60 }),
  ambient_temp_c: optionalDecimal('samples.f.ambientTemp', { min: -40, max: 60 }),
  air_content_pct: optionalDecimal('samples.f.air', { min: 0, max: 20 }),
  fresh_density: optionalDecimal('samples.f.freshDensity', { min: 1000, max: 3500 }),
  specimens: z.array(specimenPlanRowSchema).min(1, { error: msg('samples.v.noSpecimens') }).max(10),
});
export type SampleInput = z.infer<typeof sampleSchema>;

export const compressiveEntrySchema = z.object({
  specimen_id: z.uuid({ error: msg('validation.invalidId') }),
  load_kn: decimal('samples.f.load', { gt: 0 }),
  side_a_mm: optionalDecimal('samples.f.sideA', { gt: 0 }),
  side_b_mm: optionalDecimal('samples.f.sideB', { gt: 0 }),
  height_mm: optionalDecimal('samples.f.height', { gt: 0 }),
  mass_g: optionalDecimal('samples.f.mass', { gt: 0 }),
  loading_rate_mpa_s: optionalDecimal('samples.f.loadingRate', { gt: 0 }),
  lab_temp_c: optionalDecimal('samples.f.labTemp'),
  failure_ok: z.boolean(),
});

export const excludeResultSchema = z.object({
  id: z.uuid({ error: msg('validation.invalidId') }),
  reason: z
    .string()
    .trim()
    .min(3, { error: msg('validation.textMin', { field: 'fields.reason', min: 3 }) })
    .max(500, { error: msg('validation.textMax', { field: 'fields.reason', max: 500 }) }),
});

export const compressiveTestSchema = z.object({
  sample_id: z.uuid({ error: msg('validation.invalidId') }),
  age_days: z.number().int().min(0).max(365),
  tested_at: dateTime,
  device_id: deviceIdField,
  notes: optionalText(2000, 'aggregate.f.notes'),
  entries: z.array(compressiveEntrySchema).min(1, { error: msg('samples.v.noResults') }).max(24),
});
export type CompressiveTestInput = z.infer<typeof compressiveTestSchema>;

export const fieldInspectionSchema = z.object({
  inspected_at: dateTime,
  plant_id: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.uuid({ error: msg('validation.invalidId') }).nullable()),
  site_name: optionalText(300, 'samples.f.site'),
  delivery_note_no: optionalText(60, 'samples.f.deliveryNote'),
  consistency_class: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.enum(CONSISTENCY_CLASS_VALUES, { error: msg('samples.v.consistency') }).nullable()),
  concrete_class: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.enum(CONCRETE_CLASSES, { error: msg('samples.v.concreteClass') }).nullable()),
  slump_mm: optionalDecimal('samples.f.slump', { min: 0, max: 300 }),
  flow_mm: optionalDecimal('samples.f.flow', { min: 0, max: 1000 }),
  concrete_temp_c: optionalDecimal('samples.f.concreteTemp', { min: -10, max: 60 }),
  ambient_temp_c: optionalDecimal('samples.f.ambientTemp', { min: -40, max: 60 }),
  air_content_pct: optionalDecimal('samples.f.air', { min: 0, max: 20 }),
  fresh_density: optionalDecimal('samples.f.freshDensity', { min: 1000, max: 3500 }),
  result: z.enum(['pass', 'fail', 'observation']),
  notes: optionalText(2000, 'aggregate.f.notes'),
});
export type FieldInspectionInput = z.infer<typeof fieldInspectionSchema>;
