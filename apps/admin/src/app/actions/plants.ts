'use server';

import { plantSchema, uuidSchema } from '@betoniq/validation';
import { refresh } from 'next/cache';

import { requireActiveCompany } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage } from '@/lib/functions';
import { formFieldErrors, getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

function parsePlant(formData: FormData) {
  return plantSchema.safeParse({
    code: text(formData, 'code'),
    name: text(formData, 'name'),
    address: text(formData, 'address'),
    city: text(formData, 'city'),
    district: text(formData, 'district'),
    phone: text(formData, 'phone'),
  });
}

export async function createPlantAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  if (!permissions.has('plants.manage')) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  const parsed = parsePlant(formData);
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('plants').insert({ ...parsed.data, company_id: company.company_id });
  if (error) {
    if (/plants_company_code_key|duplicate/i.test(error.message)) {
      return { status: 'error', fieldErrors: { code: (await getT())('plants.codeTaken') } };
    }
    return { status: 'error', message: await dbErrorMessage(error) };
  }
  refresh();
  return { status: 'success', message: (await getT())('plants.added', { name: parsed.data.name }) };
}

export async function updatePlantAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  if (!permissions.has('plants.manage')) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  const id = uuidSchema.safeParse(formData.get('id'));
  const parsed = parsePlant(formData);
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  // The code is immutable (enforced in the database); only other fields are sent.
  const { name, address, city, district, phone } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('plants')
    .update({ name, address, city, district, phone })
    .eq('id', id.data)
    .eq('company_id', company.company_id)
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: (await getT())('plants.updated') };
}

export async function setPlantActiveAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  if (!permissions.has('plants.manage')) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };
  const active = formData.get('active') === 'true';
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('plants').update({ is_active: active }).eq('id', id.data).eq('company_id', company.company_id);
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: active ? (await getT())('plants.reactivated') : (await getT())('plants.archivedDone') };
}
