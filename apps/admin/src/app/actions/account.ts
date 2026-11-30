'use server';

import { translateAuthError } from '@betoniq/shared';

import { formFieldErrors, getLocale, getT } from '@/lib/i18n';
import { closeCompanySchema, profileUpdateSchema, updatePasswordSchema } from '@betoniq/validation';
import { refresh } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { ACTIVE_COMPANY_COOKIE, getCurrentUser, requireActiveCompany, requireUser } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage, invokeFunction } from '@/lib/functions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Invited user lands here after clicking the invitation e-mail: sets a
 * password and name, and accepts the pending invitation(s) - clicking the
 * invitation link is the consent.
 */
export async function setPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { status: 'error', message: (await getT())('profile.inviteLinkExpired') };

  const parsed = updatePasswordSchema.safeParse({ password: formData.get('password'), confirmPassword: formData.get('confirmPassword') });
  const profile = profileUpdateSchema.safeParse({ full_name: formData.get('full_name') });
  if (!parsed.success || !profile.success) {
    return {
      status: 'error',
      fieldErrors: {
        ...(parsed.success ? {} : await formFieldErrors(parsed.error.issues)),
        ...(profile.success ? {} : await formFieldErrors(profile.error.issues)),
      },
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: 'error', message: translateAuthError(error.message, await getLocale()) };
  if (profile.data.full_name) await supabase.from('profiles').update({ full_name: profile.data.full_name }).eq('id', user.id);

  const { data: invitations } = await supabase.rpc('my_invitations');
  for (const inv of invitations ?? []) {
    await supabase.rpc('accept_invitation', { p_membership_id: inv.membership_id });
  }
  redirect('/select-company');
}

/** Permanently deletes the user's account (personal data anonymised, records kept). */
export async function deleteAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  // Either language's confirmation word is accepted (SİL / DELETE).
  const confirm = String(formData.get('confirm') ?? '').trim();
  if (confirm.toLocaleUpperCase('tr-TR') !== 'SİL' && confirm.toUpperCase() !== 'DELETE') {
    return { status: 'error', fieldErrors: { confirm: (await getT())('validation.confirmDelete') } };
  }
  const { error } = await invokeFunction('delete-account', {});
  if (error) return { status: 'error', message: error };

  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  (await cookies()).delete(ACTIVE_COMPANY_COOKIE);
  redirect('/login?deleted=1');
}

export async function closeCompanyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  if (!permissions.has('company.manage')) return { status: 'error', message: (await getT())('settings.onlyAdminCloses') };
  const parsed = closeCompanySchema.safeParse({ reason: formData.get('reason'), confirm_name: formData.get('confirm_name') });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };
  const name = company.display_name ?? company.company_name;
  if (parsed.data.confirm_name.toLocaleLowerCase('tr-TR') !== name.toLocaleLowerCase('tr-TR')) {
    return { status: 'error', fieldErrors: { confirm_name: (await getT())('settings.nameMismatch') } };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc('close_company', { p_company_id: company.company_id, p_reason: parsed.data.reason });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  (await cookies()).delete(ACTIVE_COMPANY_COOKIE);
  redirect('/select-company');
}

const LOGO_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

/** Uploads the company logo to the private company-assets bucket (<company_id>/logo-*.ext). */
export async function uploadLogoAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  if (!permissions.has('settings.manage')) return { status: 'error', message: (await getT())('settings.noLogoPermission') };
  const file = formData.get('logo');
  if (!(file instanceof File) || file.size === 0) return { status: 'error', fieldErrors: { logo: (await getT())('settings.chooseFile') } };
  const ext = LOGO_TYPES[file.type];
  if (!ext) return { status: 'error', fieldErrors: { logo: (await getT())('settings.fileType') } };
  if (file.size > LOGO_MAX_BYTES) return { status: 'error', fieldErrors: { logo: 'Dosya en fazla 2 MB olabilir.' } };

  const supabase = await createSupabaseServerClient();
  const { data: current } = await supabase.from('company_settings').select('logo_path').eq('company_id', company.company_id).single();
  const path = `${company.company_id}/logo-${Date.now()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from('company-assets')
    .upload(path, file, { contentType: file.type, upsert: false, cacheControl: '3600' });
  if (uploadError) return { status: 'error', message: (await getT())('settings.uploadFailed') };

  const { error } = await supabase.from('company_settings').update({ logo_path: path }).eq('company_id', company.company_id);
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (current?.logo_path && current.logo_path !== path) {
    await supabase.storage.from('company-assets').remove([current.logo_path]);
  }
  refresh();
  return { status: 'success', message: (await getT())('settings.logoUpdated') };
}
