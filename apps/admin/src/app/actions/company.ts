'use server';

import { translateAuthError } from '@betoniq/shared';

import { formFieldErrors, getLocale, getT } from '@/lib/i18n';
import { companySettingsSchema, profileUpdateSchema, uuidSchema } from '@betoniq/validation';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { refresh } from 'next/cache';

import { ACTIVE_COMPANY_COOKIE, getMyCompanies, requireActiveCompany, requireUser } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function selectCompanyAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = uuidSchema.safeParse(formData.get('companyId'));
  if (!parsed.success) redirect('/select-company');

  // The list comes from my_companies() under RLS: only active memberships.
  const companies = await getMyCompanies();
  if (!companies.some((c) => c.company_id === parsed.data)) redirect('/select-company');

  (await cookies()).set(ACTIVE_COMPANY_COOKIE, parsed.data, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 180,
  });

  // The cookie already decides the active company; remembering it on the profile is only a convenience,
  // so it must neither delay the redirect nor block it if it fails.
  const supabase = await createSupabaseServerClient();
  after(async () => {
    await supabase.from('profiles').update({ last_company_id: parsed.data }).eq('id', user.id);
  });
  redirect('/dashboard');
}

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

export async function updateCompanySettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  if (!permissions.has('settings.manage')) {
    return { status: 'error', message: (await getT())('settings.noSettingsPermission') };
  }

  const signatories = text(formData, 'signatory_labels')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const parsed = companySettingsSchema.safeParse({
    display_name: text(formData, 'display_name'),
    address: text(formData, 'address'),
    city: text(formData, 'city'),
    district: text(formData, 'district'),
    postal_code: text(formData, 'postal_code'),
    phone: text(formData, 'phone'),
    email: text(formData, 'email'),
    website: text(formData, 'website'),
    report_title: text(formData, 'report_title'),
    report_footer: text(formData, 'report_footer'),
    signatory_labels: signatories,
    brand_primary_color: text(formData, 'brand_primary_color') || undefined,
    brand_secondary_color: text(formData, 'brand_secondary_color') || undefined,
    max_truck_minutes: text(formData, 'max_truck_minutes'),
    standard_profile: text(formData, 'standard_profile') || undefined,
  });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('company_settings')
    .update(parsed.data)
    .eq('company_id', company.company_id)
    .select('id');
  if (error) return { status: 'error', message: translateAuthError(error.message, await getLocale()) };
  // RLS filters rows the user may not update: zero rows means "not allowed".
  if (!data || data.length === 0) return { status: 'error', message: (await getT())('authErrors.forbidden') };

  refresh();
  return { status: 'success', message: (await getT())('settings.saved') };
}

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = profileUpdateSchema.safeParse({
    full_name: text(formData, 'full_name'),
    phone: text(formData, 'phone'),
    job_title: text(formData, 'job_title'),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: parsed.data.full_name ?? null,
      phone: parsed.data.phone ?? null,
      job_title: parsed.data.job_title ?? null,
    })
    .eq('id', user.id);
  if (error) return { status: 'error', message: translateAuthError(error.message, await getLocale()) };

  refresh();
  return { status: 'success', message: (await getT())('profile.updated') };
}

/** Turn the daily e-mail digest on or off for the current user. */
export async function setNotifyEmailAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const enabled = formData.get('enabled') === 'true';
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('profiles').update({ notify_email: enabled }).eq('id', user.id);
  const t = await getT();
  if (error) return { status: 'error', message: t('authErrors.failed') };
  refresh();
  return { status: 'success', message: t(enabled ? 'profile.notifySavedOn' : 'profile.notifySavedOff') };
}
