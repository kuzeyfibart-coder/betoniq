'use server';

import { actionStatusSchema, correctiveActionSchema, ebisRecordSchema, ncUpdateSchema, nonconformitySchema } from '@betoniq/validation';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireActiveCompany } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage } from '@/lib/functions';
import { formFieldErrors, getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === 'string' ? v : '';
};

async function guard(permission: 'quality.write' | 'ebis.write') {
  const ctx = await requireActiveCompany();
  const t = await getT();
  return { ctx, t, denied: ctx.permissions.has(permission) ? null : t('authErrors.forbidden') };
}

export async function createNonconformityAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, t, denied } = await guard('quality.write');
  if (denied) return { status: 'error', message: denied };
  const parsed = nonconformitySchema.safeParse({
    title: text(formData, 'title'),
    description: text(formData, 'description'),
    source_type: text(formData, 'source_type'),
    severity: text(formData, 'severity'),
    plant_id: text(formData, 'plant_id'),
    sample_id: text(formData, 'sample_id'),
  });
  if (!parsed.success) return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: await formFieldErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('nonconformities')
    .insert({ ...parsed.data, company_id: ctx.company.company_id, nc_no: '', detected_by: ctx.user.id, status: 'open' })
    .select('id')
    .single();
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  redirect(`/dashboard/quality/${data.id}?created=1`);
}

export async function updateNonconformityAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, t, denied } = await guard('quality.write');
  if (denied) return { status: 'error', message: denied };
  const parsed = ncUpdateSchema.safeParse({ id: formData.get('id'), status: text(formData, 'status'), root_cause: text(formData, 'root_cause') });
  if (!parsed.success) return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: await formFieldErrors(parsed.error.issues) };
  const closing = parsed.data.status === 'closed';
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('nonconformities')
    .update({
      status: parsed.data.status,
      root_cause: parsed.data.root_cause,
      closed_at: closing ? new Date().toISOString() : null,
      closed_by: closing ? ctx.user.id : null,
    })
    .eq('id', parsed.data.id)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: t('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: t('quality.saved') };
}

export async function addCorrectiveActionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, t, denied } = await guard('quality.write');
  if (denied) return { status: 'error', message: denied };
  const parsed = correctiveActionSchema.safeParse({
    nonconformity_id: formData.get('nonconformity_id'),
    action_type: text(formData, 'action_type'),
    description: text(formData, 'description'),
    responsible_user_id: text(formData, 'responsible_user_id'),
    due_on: text(formData, 'due_on'),
  });
  if (!parsed.success) return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: await formFieldErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('corrective_actions').insert({ ...parsed.data, company_id: ctx.company.company_id, status: 'planned' });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: t('quality.actionAdded') };
}

export async function setActionStatusAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, t, denied } = await guard('quality.write');
  if (denied) return { status: 'error', message: denied };
  const parsed = actionStatusSchema.safeParse({
    id: formData.get('id'),
    status: text(formData, 'status'),
    effectiveness_notes: text(formData, 'effectiveness_notes'),
  });
  if (!parsed.success) return { status: 'error', message: t('aggregate.fixErrors') };
  const now = new Date().toISOString();
  const s = parsed.data.status;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('corrective_actions')
    .update({
      status: s,
      completed_at: s === 'completed' || s === 'verified' ? now : null,
      verified_by: s === 'verified' ? ctx.user.id : null,
      verified_at: s === 'verified' ? now : null,
      ...(parsed.data.effectiveness_notes ? { effectiveness_notes: parsed.data.effectiveness_notes } : {}),
    })
    .eq('id', parsed.data.id)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: t('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: t('quality.saved') };
}

export async function createEbisRecordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, t, denied } = await guard('ebis.write');
  if (denied) return { status: 'error', message: denied };
  const parsed = ebisRecordSchema.safeParse({
    sample_id: text(formData, 'sample_id'),
    ebis_reference: text(formData, 'ebis_reference'),
    transaction_type: text(formData, 'transaction_type'),
    transaction_date: text(formData, 'transaction_date'),
    status: text(formData, 'status') || 'recorded',
    notes: text(formData, 'notes'),
  });
  if (!parsed.success) return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: await formFieldErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('ebis_records').insert({ ...parsed.data, company_id: ctx.company.company_id, created_by: ctx.user.id });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: t('ebis.saved') };
}
