import { z } from 'zod';

import { msg } from './messages';

export const DEVICE_TYPE_VALUES = [
  'compression_machine',
  'scale',
  'thermometer',
  'slump_cone',
  'air_meter',
  'sieve_set',
  'oven',
  'curing_tank',
  'caliper',
  'other',
] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: msg('validation.textMax', { field: 'equipment.f.notes', max }) })
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: msg('equipment.v.date') })
  .refine((v) => !Number.isNaN(Date.parse(v)), { error: msg('equipment.v.date') });

export const deviceSchema = z.object({
  name: z.string().trim().min(2, { error: msg('equipment.v.name') }).max(200, { error: msg('equipment.v.name') }),
  device_type: z.enum(DEVICE_TYPE_VALUES, { error: msg('equipment.v.type') }),
  manufacturer: optionalText(120),
  model: optionalText(120),
  serial_no: optionalText(120),
  asset_tag: optionalText(60),
  calibration_interval_months: z
    .preprocess(
      (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : Number(v.trim().replace(',', '.'))) : v),
      z.number({ error: msg('equipment.v.interval') }).int({ error: msg('equipment.v.interval') }).min(1, { error: msg('equipment.v.interval') }).max(120, { error: msg('equipment.v.interval') }).optional(),
    )
    .transform((v) => v ?? null),
  notes: optionalText(2000),
});
export type DeviceInput = z.infer<typeof deviceSchema>;

export const calibrationSchema = z
  .object({
    device_id: z.uuid({ error: msg('equipment.v.device') }),
    calibrated_on: isoDate,
    due_on: isoDate,
    certificate_no: optionalText(120),
    provider: optionalText(200),
    result: z.enum(['pass', 'adjusted', 'fail']),
    notes: optionalText(2000),
  })
  .refine((v) => v.due_on >= v.calibrated_on, { path: ['due_on'], error: msg('equipment.v.dueBefore') });
export type CalibrationInput = z.infer<typeof calibrationSchema>;
