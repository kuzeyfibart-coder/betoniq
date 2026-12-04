'use server';

import { calibrationSchema, deviceSchema } from '@betoniq/validation';
import { refresh } from 'next/cache';

import { requireActiveCompany } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage } from '@/lib/functions';
import { formFieldErrors, getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === 'string' ? v : '';
};

/** Equipment is managed by members with devices.manage; the database enforces it too. */
async function requireDeviceManager() {
  const ctx = await requireActiveCompany();
  if (!ctx.permissions.has('devices.manage')) return { ctx, denied: (await getT())('authErrors.forbidden') };
  return { ctx, denied: null };
}

export async function createDeviceAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireDeviceManager();
  if (denied) return { status: 'error', message: denied };
  const parsed = deviceSchema.safeParse({
    name: text(formData, 'name'),
    device_type: text(formData, 'device_type'),
    manufacturer: text(formData, 'manufacturer'),
    model: text(formData, 'model'),
    serial_no: text(formData, 'serial_no'),
    asset_tag: text(formData, 'asset_tag'),
    calibration_interval_months: text(formData, 'calibration_interval_months'),
    notes: text(formData, 'notes'),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('devices').insert({ ...parsed.data, company_id: ctx.company.company_id });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: (await getT())('equipment.added') };
}

export async function addCalibrationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireDeviceManager();
  if (denied) return { status: 'error', message: denied };
  const parsed = calibrationSchema.safeParse({
    device_id: text(formData, 'device_id'),
    calibrated_on: text(formData, 'calibrated_on'),
    due_on: text(formData, 'due_on'),
    certificate_no: text(formData, 'certificate_no'),
    provider: text(formData, 'provider'),
    result: text(formData, 'result'),
    notes: text(formData, 'notes'),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('device_calibrations').insert({ ...parsed.data, company_id: ctx.company.company_id });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: (await getT())('equipment.calAdded') };
}
