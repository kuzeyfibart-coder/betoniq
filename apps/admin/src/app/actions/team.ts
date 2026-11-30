'use server';

import type { AppRole } from '@betoniq/shared';
import { changeRoleSchema, disableMemberSchema, inviteMemberSchema, uuidSchema } from '@betoniq/validation';
import { refresh } from 'next/cache';
import { z } from 'zod';

import { requireActiveCompany } from '@/lib/auth';
import { getSiteUrl } from '@/lib/env';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage, invokeFunction } from '@/lib/functions';
import { formFieldErrors, getLocale, getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

async function requireMembersManage() {
  const ctx = await requireActiveCompany();
  if (!ctx.permissions.has('members.manage')) return null;
  return ctx;
}

async function denied(): Promise<FormState> {
  return { status: 'error', message: (await getT())('serverErrors.adminRequired') };
}

export async function inviteMemberAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return denied();
  const parsed = inviteMemberSchema.safeParse({
    email: formData.get('email'),
    role: formData.get('role'),
    plant_ids: formData.getAll('plant_ids'),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  const { data, error } = await invokeFunction<{ status: 'invited' | 'existing_user' }>('invite-member', {
    company_id: ctx.company.company_id,
    email: parsed.data.email,
    role: parsed.data.role,
    plant_ids: parsed.data.plant_ids,
    locale: await getLocale(),
    redirect_to: `${getSiteUrl()}/auth/callback?next=/set-password`,
  });
  if (error) return { status: 'error', message: error };

  refresh();
  const t = await getT();
  return {
    status: 'success',
    message:
      data?.status === 'existing_user'
        ? t('team.invitedExisting', { email: parsed.data.email })
        : t('team.invitedNew', { email: parsed.data.email }),
  };
}

export async function resendInvitationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return denied();
  const id = uuidSchema.safeParse(formData.get('membership_id'));
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };
  const { error } = await invokeFunction('invite-member', {
    company_id: ctx.company.company_id,
    membership_id: id.data,
    resend: true,
    locale: await getLocale(),
    redirect_to: `${getSiteUrl()}/auth/callback?next=/set-password`,
  });
  if (error) return { status: 'error', message: error };
  refresh();
  return { status: 'success', message: (await getT())('team.resent') };
}

export async function changeRoleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return denied();
  const parsed = changeRoleSchema.safeParse({ membership_id: formData.get('membership_id'), role: formData.get('role') });
  if (!parsed.success) return { status: 'error', message: (await getT())('validation.role') };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('memberships')
    .update({ role: parsed.data.role as AppRole })
    .eq('id', parsed.data.membership_id)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return denied();
  refresh();
  return { status: 'success', message: (await getT())('team.roleUpdated') };
}

export async function disableMemberAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return denied();
  const parsed = disableMemberSchema.safeParse({ membership_id: formData.get('membership_id'), reason: formData.get('reason') });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('memberships')
    .update({ status: 'disabled', disabled_reason: parsed.data.reason })
    .eq('id', parsed.data.membership_id)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return denied();
  refresh();
  return { status: 'success', message: (await getT())('team.accessDisabled') };
}

export async function enableMemberAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return denied();
  const id = uuidSchema.safeParse(formData.get('membership_id'));
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('memberships')
    .update({ status: 'active', disabled_reason: null, disabled_at: null })
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return denied();
  refresh();
  return { status: 'success', message: (await getT())('team.accessEnabled') };
}

const plantsSchema = z.object({ membership_id: z.uuid(), plant_ids: z.array(z.uuid()).max(50) });

/** Replaces the plant restriction of a membership (no plants = all plants). */
export async function setMemberPlantsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return denied();
  const parsed = plantsSchema.safeParse({ membership_id: formData.get('membership_id'), plant_ids: formData.getAll('plant_ids') });
  if (!parsed.success) return { status: 'error', message: (await getT())('team.invalidPlants') };

  const supabase = await createSupabaseServerClient();
  const companyId = ctx.company.company_id;
  const { error: delError } = await supabase
    .from('membership_plants')
    .delete()
    .eq('membership_id', parsed.data.membership_id)
    .eq('company_id', companyId);
  if (delError) return { status: 'error', message: await dbErrorMessage(delError) };
  if (parsed.data.plant_ids.length > 0) {
    const { error } = await supabase.from('membership_plants').insert(
      parsed.data.plant_ids.map((plant_id) => ({ company_id: companyId, membership_id: parsed.data.membership_id, plant_id })),
    );
    if (error) return { status: 'error', message: await dbErrorMessage(error) };
  }
  refresh();
  return {
    status: 'success',
    message: parsed.data.plant_ids.length ? (await getT())('team.plantsSaved') : (await getT())('team.plantsCleared'),
  };
}
