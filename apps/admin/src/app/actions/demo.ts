'use server';

import { uuidSchema } from '@betoniq/validation';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { ACTIVE_COMPANY_COOKIE, getMyCompanies, requireActiveCompany, requireUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Makes the freshly created sample company the active one and opens the panel. */
export async function openDemoAction(companyId: string): Promise<void> {
  const user = await requireUser();
  const parsed = uuidSchema.safeParse(companyId);
  if (!parsed.success) redirect('/select-company');

  // The list comes from my_companies() under RLS: only the user's own, active memberships.
  const companies = await getMyCompanies();
  if (!companies.some((c) => c.company_id === parsed.data && c.is_demo)) redirect('/select-company');

  (await cookies()).set(ACTIVE_COMPANY_COOKIE, parsed.data, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 180,
  });
  const supabase = await createSupabaseServerClient();
  await supabase.from('profiles').update({ last_company_id: parsed.data }).eq('id', user.id);
  redirect('/dashboard');
}

/** Archives the active sample company and returns to the company list. */
export async function closeDemoAction(): Promise<void> {
  const { company } = await requireActiveCompany();
  if (!company.is_demo) redirect('/dashboard');
  const supabase = await createSupabaseServerClient();
  await supabase.rpc('close_company', { p_company_id: company.company_id, p_reason: (await getT())('mobile.demoCloseReason') });
  (await cookies()).delete(ACTIVE_COMPANY_COOKIE);
  redirect('/select-company');
}
