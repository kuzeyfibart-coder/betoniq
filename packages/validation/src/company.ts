import { COMPANY_TYPES } from '@betoniq/shared';
import { z } from 'zod';

/** Optional free text: trims, empty string -> null, enforces max length. */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} en fazla ${max} karakter olabilir.` })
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
  .regex(/^#[0-9A-Fa-f]{6}$/, { error: 'Renk #RRGGBB biçiminde olmalıdır.' });

export const companySettingsSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, { error: 'Görünen ad en az 2 karakter olmalıdır.' })
    .max(200, { error: 'Görünen ad en fazla 200 karakter olabilir.' }),
  address: optionalText(500, 'Adres'),
  city: optionalText(80, 'İl'),
  district: optionalText(80, 'İlçe'),
  postal_code: optionalPattern(/^[0-9]{5}$/, 'Posta kodu 5 haneli olmalıdır.'),
  phone: optionalText(30, 'Telefon'),
  email: optionalPattern(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Geçerli bir e-posta adresi girin.'),
  website: optionalPattern(/^https?:\/\//i, 'Web adresi http:// veya https:// ile başlamalıdır.'),
  report_title: optionalText(200, 'Rapor başlığı'),
  report_footer: optionalText(1000, 'Rapor alt bilgisi'),
  signatory_labels: z
    .array(z.string().trim().min(1).max(60, { error: 'İmza etiketi en fazla 60 karakter olabilir.' }))
    .max(6, { error: 'En fazla 6 imza etiketi tanımlanabilir.' })
    .optional(),
  brand_primary_color: hexColor.optional(),
  brand_secondary_color: hexColor.optional(),
});
export type CompanySettingsInput = z.infer<typeof companySettingsSchema>;

export const createCompanySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: 'Şirket adı en az 2 karakter olmalıdır.' })
    .max(200, { error: 'Şirket adı en fazla 200 karakter olabilir.' }),
  company_type: z.enum(COMPANY_TYPES, { error: 'Şirket türünü seçin.' }),
  plant_name: optionalText(200, 'Tesis adı'),
  plant_code: optionalPattern(/^[A-Za-z0-9_-]{1,20}$/, 'Tesis kodu harf, rakam, - ve _ içerebilir (en fazla 20).'),
});
export type CreateCompanyInput = z.infer<typeof createCompanySchema>;

export const profileUpdateSchema = z.object({
  full_name: optionalText(200, 'Ad soyad'),
  phone: optionalText(30, 'Telefon'),
  job_title: optionalText(120, 'Unvan'),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

/** Accepts only RFC 4122 UUIDs - used for ids coming from cookies / params. */
export const uuidSchema = z.uuid({ error: 'Geçersiz kimlik.' });
