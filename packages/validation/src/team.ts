import { COMPANY_TYPES, INVITABLE_ROLES } from '@betoniq/shared';
import { z } from 'zod';

import { newPasswordSchema } from './auth';

const email = z
  .string({ error: 'E-posta adresi zorunludur.' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Geçerli bir e-posta adresi girin.' }));

const plantCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{1,20}$/, { error: 'Tesis kodu büyük harf, rakam, - ve _ içerebilir (en fazla 20 karakter).' });

const plantName = z
  .string()
  .trim()
  .min(2, { error: 'Tesis adı en az 2 karakter olmalıdır.' })
  .max(200, { error: 'Tesis adı en fazla 200 karakter olabilir.' });

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} en fazla ${max} karakter olabilir.` })
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

/** Self-service sign-up. */
export const signUpSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, { error: 'Ad soyad en az 2 karakter olmalıdır.' })
      .max(200, { error: 'Ad soyad en fazla 200 karakter olabilir.' }),
    email,
    password: newPasswordSchema,
    confirmPassword: z.string(),
    accept_terms: z.literal(true, { error: 'Devam etmek için kullanım koşullarını ve gizlilik politikasını kabul etmelisiniz.' }),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], error: 'Şifreler eşleşmiyor.' });
export type SignUpInput = z.infer<typeof signUpSchema>;

/** Company set-up wizard (first company of a self-service user). */
export const onboardingSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: 'Şirket adı en az 2 karakter olmalıdır.' })
    .max(200, { error: 'Şirket adı en fazla 200 karakter olabilir.' }),
  company_type: z.enum(COMPANY_TYPES, { error: 'Şirket türünü seçin.' }),
  plant_name: plantName,
  plant_code: plantCode,
  city: optionalText(80, 'İl'),
  tax_number: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional()
    .refine((v) => v == null || /^[0-9]{10,11}$/.test(v), { error: 'Vergi / TC kimlik numarası 10 veya 11 haneli olmalıdır.' }),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

export const inviteMemberSchema = z.object({
  email,
  role: z.enum(INVITABLE_ROLES as [string, ...string[]], { error: 'Rol seçin.' }),
  plant_ids: z.array(z.uuid()).max(50).default([]),
});
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const changeRoleSchema = z.object({
  membership_id: z.uuid(),
  role: z.enum(INVITABLE_ROLES as [string, ...string[]], { error: 'Rol seçin.' }),
});

export const disableMemberSchema = z.object({
  membership_id: z.uuid(),
  reason: z
    .string()
    .trim()
    .min(3, { error: 'Gerekçe en az 3 karakter olmalıdır.' })
    .max(500, { error: 'Gerekçe en fazla 500 karakter olabilir.' }),
});

export const plantSchema = z.object({
  code: plantCode,
  name: plantName,
  address: optionalText(500, 'Adres'),
  city: optionalText(80, 'İl'),
  district: optionalText(80, 'İlçe'),
  phone: optionalText(30, 'Telefon'),
});
export type PlantInput = z.infer<typeof plantSchema>;

export const closeCompanySchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, { error: 'Kapatma gerekçesi en az 3 karakter olmalıdır.' })
    .max(500, { error: 'Gerekçe en fazla 500 karakter olabilir.' }),
  confirm_name: z.string().trim(),
});
