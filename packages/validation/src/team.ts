import { COMPANY_TYPES, INVITABLE_ROLES, type MessageKey } from '@betoniq/shared';
import { z } from 'zod';

import { newPasswordSchema } from './auth';
import { msg } from './messages';

const email = z
  .string({ error: msg('validation.emailRequired') })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: msg('validation.emailInvalid') }));

const plantCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{1,20}$/, { error: msg('validation.plantCode') });

const plantName = z
  .string()
  .trim()
  .min(2, { error: msg('validation.textMin', { field: 'fields.plantName', min: 2 }) })
  .max(200, { error: msg('validation.textMax', { field: 'fields.plantName', max: 200 }) });

const optionalText = (max: number, field: MessageKey) =>
  z
    .string()
    .trim()
    .max(max, { error: msg('validation.textMax', { field, max }) })
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

/** Self-service sign-up. */
export const signUpSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, { error: msg('validation.textMin', { field: 'fields.fullName', min: 2 }) })
      .max(200, { error: msg('validation.textMax', { field: 'fields.fullName', max: 200 }) }),
    email,
    password: newPasswordSchema,
    confirmPassword: z.string(),
    accept_terms: z.literal(true, { error: msg('validation.acceptTerms') }),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], error: msg('validation.passwordsMismatch') });
export type SignUpInput = z.infer<typeof signUpSchema>;

/** Company set-up wizard (first company of a self-service user). */
export const onboardingSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: msg('validation.textMin', { field: 'fields.companyName', min: 2 }) })
    .max(200, { error: msg('validation.textMax', { field: 'fields.companyName', max: 200 }) }),
  company_type: z.enum(COMPANY_TYPES, { error: msg('validation.companyType') }),
  plant_name: plantName,
  plant_code: plantCode,
  city: optionalText(80, 'fields.city'),
  tax_number: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional()
    .refine((v) => v == null || /^[0-9]{10,11}$/.test(v), { error: msg('validation.taxNumber') }),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

export const inviteMemberSchema = z.object({
  email,
  role: z.enum(INVITABLE_ROLES as [string, ...string[]], { error: msg('validation.role') }),
  plant_ids: z.array(z.uuid()).max(50).default([]),
});
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const changeRoleSchema = z.object({
  membership_id: z.uuid(),
  role: z.enum(INVITABLE_ROLES as [string, ...string[]], { error: msg('validation.role') }),
});

export const disableMemberSchema = z.object({
  membership_id: z.uuid(),
  reason: z
    .string()
    .trim()
    .min(3, { error: msg('validation.textMin', { field: 'fields.reason', min: 3 }) })
    .max(500, { error: msg('validation.textMax', { field: 'fields.reason', max: 500 }) }),
});

export const plantSchema = z.object({
  code: plantCode,
  name: plantName,
  address: optionalText(500, 'fields.address'),
  city: optionalText(80, 'fields.city'),
  district: optionalText(80, 'fields.district'),
  phone: optionalText(30, 'fields.phone'),
});
export type PlantInput = z.infer<typeof plantSchema>;

export const closeCompanySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, { error: msg('validation.textMin', { field: 'fields.closeReason', min: 3 }) })
    .max(500, { error: msg('validation.textMax', { field: 'fields.reason', max: 500 }) }),
  confirm_name: z.string().trim(),
});
