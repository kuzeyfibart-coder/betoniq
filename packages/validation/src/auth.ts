import { z } from 'zod';

import { msg } from './messages';

const email = z
  .string({ error: msg('validation.emailRequired') })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: msg('validation.emailInvalid') }));

export const loginSchema = z.object({
  email,
  password: z.string({ error: msg('validation.passwordRequired') }).min(1, { error: msg('validation.passwordRequired') }),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const PASSWORD_MIN_LENGTH = 10;

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, { error: msg('validation.passwordMin', { min: PASSWORD_MIN_LENGTH }) })
  .max(72, { error: msg('validation.passwordMax') })
  .regex(/[A-Za-zÇĞİÖŞÜçğıöşü]/, { error: msg('validation.passwordLetter') })
  .regex(/[0-9]/, { error: msg('validation.passwordDigit') });

export const updatePasswordSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    error: msg('validation.passwordsMismatch'),
  });
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;
