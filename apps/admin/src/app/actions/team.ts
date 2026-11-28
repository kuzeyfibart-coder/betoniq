'use server';

import type { AppRole } from '@betoniq/shared';
import { changeRoleSchema, disableMemberSchema, fieldErrors, inviteMemberSchema, uuidSchema } from '@betoniq/validation';
import { refresh } from 'next/cache';
import { z } from 'zod';

import { requireActiveCompany } from '@/lib/auth';
import { getSiteUrl } from '@/lib/env';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage, invokeFunction } from '@/lib/functions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

async function requireMembersManage() {
  const ctx = await requireActiveCompany();
  if (!ctx.permissions.has('members.manage')) return null;
  return ctx;
}

const DENIED: FormState = { status: 'error', message: 'Ekip yönetimi için Şirket Yöneticisi yetkisi gerekir.' };

export async function inviteMemberAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return DENIED;
  const parsed = inviteMemberSchema.safeParse({
    email: formData.get('email'),
    role: formData.get('role'),
    plant_ids: formData.getAll('plant_ids'),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues) };

  const { data, error } = await invokeFunction<{ status: 'invited' | 'existing_user' }>('invite-member', {
    company_id: ctx.company.company_id,
    email: parsed.data.email,
    role: parsed.data.role,
    plant_ids: parsed.data.plant_ids,
    redirect_to: `${getSiteUrl()}/auth/callback?next=/set-password`,
  });
  if (error) return { status: 'error', message: error };

  refresh();
  return {
    status: 'success',
    message:
      data?.status === 'existing_user'
        ? `${parsed.data.email} zaten BetonIQ kullanıcısı; giriş yaptığında davetinizi görecek.`
        : `${parsed.data.email} adresine davet e-postası gönderildi.`,
  };
}

export async function resendInvitationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return DENIED;
  const id = uuidSchema.safeParse(formData.get('membership_id'));
  if (!id.success) return { status: 'error', message: 'Geçersiz davet.' };
  const { error } = await invokeFunction('invite-member', {
    company_id: ctx.company.company_id,
    membership_id: id.data,
    resend: true,
    redirect_to: `${getSiteUrl()}/auth/callback?next=/set-password`,
  });
  if (error) return { status: 'error', message: error };
  refresh();
  return { status: 'success', message: 'Davet yeniden gönderildi; süre 7 gün uzatıldı.' };
}

export async function changeRoleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return DENIED;
  const parsed = changeRoleSchema.safeParse({ membership_id: formData.get('membership_id'), role: formData.get('role') });
  if (!parsed.success) return { status: 'error', message: 'Geçersiz rol.' };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('memberships')
    .update({ role: parsed.data.role as AppRole })
    .eq('id', parsed.data.membership_id)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: dbErrorMessage(error) };
  if (!data?.length) return DENIED;
  refresh();
  return { status: 'success', message: 'Rol güncellendi.' };
}

export async function disableMemberAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return DENIED;
  const parsed = disableMemberSchema.safeParse({ membership_id: formData.get('membership_id'), reason: formData.get('reason') });
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('memberships')
    .update({ status: 'disabled', disabled_reason: parsed.data.reason })
    .eq('id', parsed.data.membership_id)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: dbErrorMessage(error) };
  if (!data?.length) return DENIED;
  refresh();
  return { status: 'success', message: 'Erişim kapatıldı.' };
}

export async function enableMemberAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return DENIED;
  const id = uuidSchema.safeParse(formData.get('membership_id'));
  if (!id.success) return { status: 'error', message: 'Geçersiz üyelik.' };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('memberships')
    .update({ status: 'active', disabled_reason: null, disabled_at: null })
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: dbErrorMessage(error) };
  if (!data?.length) return DENIED;
  refresh();
  return { status: 'success', message: 'Erişim yeniden açıldı.' };
}

const plantsSchema = z.object({ membership_id: z.uuid(), plant_ids: z.array(z.uuid()).max(50) });

/** Replaces the plant restriction of a membership (no plants = all plants). */
export async function setMemberPlantsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireMembersManage();
  if (!ctx) return DENIED;
  const parsed = plantsSchema.safeParse({ membership_id: formData.get('membership_id'), plant_ids: formData.getAll('plant_ids') });
  if (!parsed.success) return { status: 'error', message: 'Geçersiz tesis seçimi.' };

  const supabase = await createSupabaseServerClient();
  const companyId = ctx.company.company_id;
  const { error: delError } = await supabase
    .from('membership_plants')
    .delete()
    .eq('membership_id', parsed.data.membership_id)
    .eq('company_id', companyId);
  if (delError) return { status: 'error', message: dbErrorMessage(delError) };
  if (parsed.data.plant_ids.length > 0) {
    const { error } = await supabase.from('membership_plants').insert(
      parsed.data.plant_ids.map((plant_id) => ({ company_id: companyId, membership_id: parsed.data.membership_id, plant_id })),
    );
    if (error) return { status: 'error', message: dbErrorMessage(error) };
  }
  refresh();
  return {
    status: 'success',
    message: parsed.data.plant_ids.length ? 'Tesis kısıtı kaydedildi.' : 'Kısıt kaldırıldı; tüm tesislere erişebilir.',
  };
}
