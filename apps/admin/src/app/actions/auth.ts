'use server';

import { translateAuthError } from '@betoniq/shared';
import { fieldErrors, forgotPasswordSchema, loginSchema, updatePasswordSchema } from '@betoniq/validation';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { ACTIVE_COMPANY_COOKIE, getCurrentUser, safeNextPath } from '@/lib/auth';
import { getSiteUrl } from '@/lib/env';
import type { FormState } from '@/lib/form-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: formData.get('email'), password: formData.get('password') });
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { status: 'error', message: translateAuthError(error.message) };

  redirect(safeNextPath(formData.get('next')));
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  (await cookies()).delete(ACTIVE_COMPANY_COOKIE);
  redirect('/login');
}

export async function requestPasswordResetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get('email') });
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${getSiteUrl()}/auth/confirm?next=/update-password`,
  });
  // Never reveal whether the address exists; surface only rate limiting.
  if (error && /rate|too many/i.test(error.message)) {
    return { status: 'error', message: translateAuthError(error.message) };
  }
  return {
    status: 'success',
    message: 'Bu e-posta adresi kayıtlıysa, şifre sıfırlama bağlantısı gönderildi. Gelen kutunuzu kontrol edin.',
  };
}

export async function updatePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) {
    return { status: 'error', message: 'Bağlantının süresi dolmuş. Lütfen yeniden şifre sıfırlama isteyin.' };
  }
  const parsed = updatePasswordSchema.safeParse({
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: 'error', message: translateAuthError(error.message) };
  redirect('/dashboard');
}
