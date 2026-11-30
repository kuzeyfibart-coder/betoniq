'use server';

import { LOCALE_TAGS, normalizeLocale } from '@betoniq/shared';
import { cookies } from 'next/headers';

import { getCurrentUser } from '@/lib/auth';
import { LOCALE_COOKIE } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Saves the interface language: a long-lived cookie for this browser and, when
 * signed in, the profile (profiles.locale) plus the auth user's metadata so
 * emails (invites, password resets, trial reminders) go out in this language.
 */
export async function setLocaleAction(value: string): Promise<void> {
  const locale = normalizeLocale(value);
  if (!locale) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });

  const user = await getCurrentUser();
  if (!user) return;
  const supabase = await createSupabaseServerClient();
  await Promise.all([
    supabase.from('profiles').update({ locale: LOCALE_TAGS[locale] }).eq('id', user.id),
    supabase.auth.updateUser({ data: { locale } }),
  ]);
}
