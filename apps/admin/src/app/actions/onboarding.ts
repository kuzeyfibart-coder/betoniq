'use server';

import { onboardingSchema, uuidSchema } from '@betoniq/validation';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { ACTIVE_COMPANY_COOKIE, requireUser } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage } from '@/lib/functions';
import { formFieldErrors } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

async function setActiveCompany(userId: string, companyId: string): Promise<void> {
  (await cookies()).set(ACTIVE_COMPANY_COOKIE, companyId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 180,
  });
  const supabase = await createSupabaseServerClient();
  await supabase.from('profiles').update({ last_company_id: companyId }).eq('id', userId);
}

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

/** Company set-up wizard: creates the company (trial starts) and its first plant. */
export async function createCompanyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = onboardingSchema.safeParse({
    name: text(formData, 'name'),
    company_type: text(formData, 'company_type'),
    plant_name: text(formData, 'plant_name'),
    plant_code: text(formData, 'plant_code'),
    city: text(formData, 'city'),
    tax_number: text(formData, 'tax_number'),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { data: companyId, error } = await supabase.rpc('create_company', {
    p_name: parsed.data.name,
    p_company_type: parsed.data.company_type,
    p_plant_name: parsed.data.plant_name,
    p_plant_code: parsed.data.plant_code,
  });
  if (error || !companyId) return { status: 'error', message: await dbErrorMessage(error) };

  // Optional details (best effort - the company already exists).
  if (parsed.data.tax_number) {
    await supabase.from('companies').update({ tax_number: parsed.data.tax_number }).eq('id', companyId);
  }
  if (parsed.data.city) {
    await supabase.from('company_settings').update({ city: parsed.data.city }).eq('company_id', companyId);
  }

  await setActiveCompany(user.id, companyId);
  redirect('/dashboard?welcome=1');
}

export async function acceptInvitationAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = uuidSchema.safeParse(formData.get('membershipId'));
  if (!parsed.success) redirect('/select-company');

  const supabase = await createSupabaseServerClient();
  const { data: companyId, error } = await supabase.rpc('accept_invitation', { p_membership_id: parsed.data });
  if (error || !companyId) redirect('/select-company?invite=expired');

  await setActiveCompany(user.id, companyId);
  redirect('/dashboard');
}

export async function declineInvitationAction(formData: FormData): Promise<void> {
  await requireUser();
  const parsed = uuidSchema.safeParse(formData.get('membershipId'));
  if (parsed.success) {
    const supabase = await createSupabaseServerClient();
    await supabase.rpc('decline_invitation', { p_membership_id: parsed.data });
  }
  redirect('/select-company');
}
