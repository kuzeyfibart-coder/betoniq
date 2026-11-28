'use server';

import { fieldErrors, plantSchema, uuidSchema } from '@betoniq/validation';
import { refresh } from 'next/cache';

import { requireActiveCompany } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage } from '@/lib/functions';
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
  if (!permissions.has('plants.manage')) return { status: 'error', message: 'Tesis ekleme yetkiniz yok.' };
  const parsed = parsePlant(formData);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('plants').insert({ ...parsed.data, company_id: company.company_id });
  if (error) {
    if (/plants_company_code_key|duplicate/i.test(error.message)) {
      return { status: 'error', fieldErrors: { code: 'Bu tesis kodu zaten kullanılıyor.' } };
    }
    return { status: 'error', message: dbErrorMessage(error) };
  }
  refresh();
  return { status: 'success', message: `${parsed.data.name} eklendi.` };
}

export async function updatePlantAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  if (!permissions.has('plants.manage')) return { status: 'error', message: 'Tesis düzenleme yetkiniz yok.' };
  const id = uuidSchema.safeParse(formData.get('id'));
  const parsed = parsePlant(formData);
  if (!id.success) return { status: 'error', message: 'Geçersiz tesis.' };
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrors(parsed.error.issues) };

  // The code is immutable (enforced in the database); only other fields are sent.
  const { name, address, city, district, phone } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('plants')
    .update({ name, address, city, district, phone })
    .eq('id', id.data)
    .eq('company_id', company.company_id)
    .select('id');
  if (error) return { status: 'error', message: dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: 'Bu işlem için yetkiniz yok.' };
  refresh();
  return { status: 'success', message: 'Tesis güncellendi.' };
}

export async function setPlantActiveAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  if (!permissions.has('plants.manage')) return { status: 'error', message: 'Bu işlem için yetkiniz yok.' };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: 'Geçersiz tesis.' };
  const active = formData.get('active') === 'true';
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('plants').update({ is_active: active }).eq('id', id.data).eq('company_id', company.company_id);
  if (error) return { status: 'error', message: dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: active ? 'Tesis yeniden etkinleştirildi.' : 'Tesis arşivlendi.' };
}
