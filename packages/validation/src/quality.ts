import { z } from 'zod';

import { msg } from './messages';

export const NC_SOURCES = ['test_result', 'field_inspection', 'aggregate_test', 'customer_complaint', 'internal_audit', 'supplier', 'other'] as const;
export const NC_SEVERITIES = ['minor', 'major', 'critical'] as const;
export const NC_STATUSES = ['open', 'investigating', 'action_required', 'closed', 'cancelled'] as const;
export const ACTION_TYPES = ['containment', 'corrective', 'preventive'] as const;
export const ACTION_STATUSES = ['planned', 'in_progress', 'completed', 'verified', 'cancelled'] as const;
export const EBIS_TYPES = ['sample_registration', 'test_result_entry', 'result_correction', 'cancellation', 'other'] as const;
export const EBIS_STATUSES = ['pending', 'recorded', 'rejected', 'cancelled'] as const;

const text = (min: number, max: number, field: Parameters<typeof msg>[0]) =>
  z
    .string()
    .trim()
    .min(min, { error: msg('validation.textMin', { field, min }) })
    .max(max, { error: msg('validation.textMax', { field, max }) });

const optional = (max: number, field: Parameters<typeof msg>[0]) =>
  z
    .string()
    .trim()
    .max(max, { error: msg('validation.textMax', { field, max }) })
    .transform((v) => (v === '' ? null : v));

const optionalUuid = z
  .string()
  .transform((v) => (v === '' ? null : v))
  .pipe(z.uuid({ error: msg('validation.invalidId') }).nullable());

const optionalDate = z
  .string()
  .transform((v) => (v === '' ? null : v))
  .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: msg('aggregate.v.date') }).nullable());

export const nonconformitySchema = z.object({
  title: text(3, 300, 'quality.f.title'),
  description: optional(5000, 'quality.f.description'),
  source_type: z.enum(NC_SOURCES, { error: msg('quality.v.source') }),
  severity: z.enum(NC_SEVERITIES, { error: msg('quality.v.severity') }),
  plant_id: optionalUuid,
  sample_id: optionalUuid,
});

export const ncUpdateSchema = z.object({
  id: z.uuid({ error: msg('validation.invalidId') }),
  status: z.enum(NC_STATUSES, { error: msg('quality.v.status') }),
  root_cause: optional(5000, 'quality.f.rootCause'),
});

export const correctiveActionSchema = z.object({
  nonconformity_id: z.uuid({ error: msg('validation.invalidId') }),
  action_type: z.enum(ACTION_TYPES, { error: msg('quality.v.actionType') }),
  description: text(3, 5000, 'quality.f.actionDescription'),
  responsible_user_id: optionalUuid,
  due_on: optionalDate,
});

export const actionStatusSchema = z.object({
  id: z.uuid({ error: msg('validation.invalidId') }),
  status: z.enum(ACTION_STATUSES, { error: msg('quality.v.status') }),
  effectiveness_notes: optional(5000, 'quality.f.effectiveness'),
});

export const ebisRecordSchema = z.object({
  sample_id: z.uuid({ error: msg('ebis.v.sample') }),
  ebis_reference: text(1, 100, 'ebis.f.reference'),
  transaction_type: z.enum(EBIS_TYPES, { error: msg('ebis.v.type') }),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: msg('aggregate.v.date') }),
  status: z.enum(EBIS_STATUSES, { error: msg('ebis.v.status') }),
  notes: optional(2000, 'aggregate.f.notes'),
});
