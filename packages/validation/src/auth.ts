import { z } from 'zod';

const email = z
  .string({ error: 'E-posta adresi zorunludur.' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Geçerli bir e-posta adresi girin.' }));

export const loginSchema = z.object({
  email,
  password: z.string({ error: 'Şifre zorunludur.' }).min(1, { error: 'Şifre zorunludur.' }),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const PASSWORD_MIN_LENGTH = 10;

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, { error: `Şifre en az ${PASSWORD_MIN_LENGTH} karakter olmalıdır.` })
  .max(72, { error: 'Şifre en fazla 72 karakter olabilir.' })
  .regex(/[A-Za-zÇĞİÖŞÜçğıöşü]/, { error: 'Şifre en az bir harf içermelidir.' })
  .regex(/[0-9]/, { error: 'Şifre en az bir rakam içermelidir.' });

export const updatePasswordSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    error: 'Şifreler eşleşmiyor.',
  });
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;
