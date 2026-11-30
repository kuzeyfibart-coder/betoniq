'use server';

import { TERMS_VERSION, translateAuthError } from '@betoniq/shared';
import { fieldErrors, forgotPasswordSchema, loginSchema, signUpSchema, updatePasswordSchema } from '@betoniq/validation';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { ACTIVE_COMPANY_COOKIE, getCurrentUser, safeNextPath } from '@/lib/auth';
import { getSiteUrl } from '@/lib/env';
import type { FormState } from '@/lib/form-state';
import { createEmailLinkClient } from '@/lib/supabase/email-links';
import { getLocale, getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Turnstile token from the form (verified by Supabase Auth when CAPTCHA is enabled). */
function captchaOptions(formData: FormData): { captchaToken?: string } {
  const token = formData.get('cf-turnstile-response');
  return typeof token === 'string' && token ? { captchaToken: token } : {};
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: formData.get('email'), password: formData.get('password') });
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ ...parsed.data, options: captchaOptions(formData) });
  if (error) return { status: 'error', message: translateAuthError(error.message, await getLocale()) };

  redirect(safeNextPath(formData.get('next')));
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse({
    full_name: formData.get('full_name'),
    email: formData.get('email'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
    accept_terms: formData.get('accept_terms') === 'on',
  });
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues) };

  // Implicit-flow client: the confirmation link works in any browser (see email-links.ts).
  const { data, error } = await createEmailLinkClient().auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${getSiteUrl()}/auth/callback?next=/onboarding`,
      // locale: sign-up and later auth emails are sent in this language.
      data: { full_name: parsed.data.full_name, terms_version: TERMS_VERSION, locale: await getLocale() },
      ...captchaOptions(formData),
    },
  });
  if (error) return { status: 'error', message: translateAuthError(error.message, await getLocale()) };

  // With email confirmation on, there is no session yet. (For an address that
  // already exists Supabase also answers without a session - same message, so
  // the form never reveals which addresses are registered.) If confirmation is
  // ever turned off, the user simply signs in.
  if (data.session) redirect('/login');
  return {
    status: 'success',
    message: (await getT())('auth.signupSent', { email: parsed.data.email }),
  };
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

  // Implicit-flow client: the reset link works in any browser/device (see email-links.ts).
  const { error } = await createEmailLinkClient().auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${getSiteUrl()}/auth/callback?next=/update-password`,
    ...captchaOptions(formData),
  });
  // Never reveal whether the address exists; surface only rate limiting.
  if (error && /rate|too many/i.test(error.message)) {
    return { status: 'error', message: translateAuthError(error.message, await getLocale()) };
  }
  return {
    status: 'success',
    message: (await getT())('auth.resetSent'),
  };
}

export async function updatePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) {
    return { status: 'error', message: (await getT())('auth.resetLinkExpired') };
  }
  const parsed = updatePasswordSchema.safeParse({
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: 'error', message: translateAuthError(error.message, await getLocale()) };
  redirect('/dashboard');
}
