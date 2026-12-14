import { COMPANY_TYPES, type MessageKey } from '@betoniq/shared';
import { z } from 'zod';

import { msg } from './messages';

/** Optional free text: trims, empty string -> null, enforces max length. */
const optionalText = (max: number, field: MessageKey) =>
  z
    .string()
    .trim()
    .max(max, { error: msg('validation.textMax', { field, max }) })
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

const optionalPattern = (pattern: RegExp, message: string) =>
  z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional()
    .refine((v) => v == null || pattern.test(v), { error: message });

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, { error: msg('validation.colorHex') });

export const companySettingsSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, { error: msg('validation.textMin', { field: 'fields.displayName', min: 2 }) })
    .max(200, { error: msg('validation.textMax', { field: 'fields.displayName', max: 200 }) }),
  address: optionalText(500, 'fields.address'),
  city: optionalText(80, 'fields.city'),
  district: optionalText(80, 'fields.district'),
  postal_code: optionalPattern(/^[0-9]{5}$/, msg('validation.postalCode')),
  phone: optionalText(30, 'fields.phone'),
  email: optionalPattern(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, msg('validation.emailInvalid')),
  website: optionalPattern(/^https?:\/\//i, msg('validation.website')),
  report_title: optionalText(200, 'fields.reportTitle'),
  report_footer: optionalText(1000, 'fields.reportFooter'),
  signatory_labels: z
    .array(z.string().trim().min(1).max(60, { error: msg('validation.signatoryMaxLength') }))
    .max(6, { error: msg('validation.signatoryMaxCount') })
    .optional(),
  brand_primary_color: hexColor.optional(),
  brand_secondary_color: hexColor.optional(),
  standard_profile: z.enum(['ts13515', 'en206'], { error: msg('settings.standardProfileInvalid') }).optional(),
  max_truck_minutes: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 10 && v <= 600), { error: msg('settings.maxTruckMinutesInvalid') })
    .optional(),
});
export type CompanySettingsInput = z.infer<typeof companySettingsSchema>;

export const createCompanySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: msg('validation.textMin', { field: 'fields.companyName', min: 2 }) })
    .max(200, { error: msg('validation.textMax', { field: 'fields.companyName', max: 200 }) }),
  company_type: z.enum(COMPANY_TYPES, { error: msg('validation.companyType') }),
  plant_name: optionalText(200, 'fields.plantName'),
  plant_code: optionalPattern(/^[A-Za-z0-9_-]{1,20}$/, msg('validation.plantCode')),
});
export type CreateCompanyInput = z.infer<typeof createCompanySchema>;

export const profileUpdateSchema = z.object({
  full_name: optionalText(200, 'fields.fullName'),
  phone: optionalText(30, 'fields.phone'),
  job_title: optionalText(120, 'fields.jobTitle'),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

/** Accepts only RFC 4122 UUIDs - used for ids coming from cookies / params. */
export const uuidSchema = z.uuid({ error: msg('validation.invalidId') });
