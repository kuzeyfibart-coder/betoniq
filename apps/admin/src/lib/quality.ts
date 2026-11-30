import 'server-only';

import { createSupabaseServerClient } from './supabase/server';

export type NcRow = {
  id: string;
  nc_no: string;
  title: string;
  description: string | null;
  source_type: string;
  severity: 'minor' | 'major' | 'critical';
  status: 'open' | 'investigating' | 'action_required' | 'closed' | 'cancelled';
  root_cause: string | null;
  detected_at: string;
  closed_at: string | null;
  sample_id: string | null;
  plant_id: string | null;
};

export type ActionRow = {
  id: string;
  action_type: 'containment' | 'corrective' | 'preventive';
  description: string;
  responsible_user_id: string | null;
  due_on: string | null;
  status: 'planned' | 'in_progress' | 'completed' | 'verified' | 'cancelled';
  completed_at: string | null;
  effectiveness_notes: string | null;
  verified_at: string | null;
};

const NC_COLUMNS = 'id, nc_no, title, description, source_type, severity, status, root_cause, detected_at, closed_at, sample_id, plant_id';

export async function listNonconformities(companyId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('nonconformities')
    .select(`${NC_COLUMNS}, corrective_actions(id, status, due_on)`)
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .order('detected_at', { ascending: false })
    .limit(300);
  if (error) return null;
  return (data ?? []) as unknown as (NcRow & { corrective_actions: { id: string; status: string; due_on: string | null }[] })[];
}

export async function getNonconformity(companyId: string, id: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: nc }, { data: actions }] = await Promise.all([
    supabase.from('nonconformities').select(NC_COLUMNS).eq('company_id', companyId).eq('id', id).is('deleted_at', null).maybeSingle(),
    supabase
      .from('corrective_actions')
      .select('id, action_type, description, responsible_user_id, due_on, status, completed_at, effectiveness_notes, verified_at')
      .eq('company_id', companyId)
      .eq('nonconformity_id', id)
      .is('deleted_at', null)
      .order('created_at'),
  ]);
  if (!nc) return null;
  let sampleNo: string | null = null;
  if ((nc as NcRow).sample_id) {
    const { data: s } = await supabase.from('samples').select('sample_no').eq('id', (nc as NcRow).sample_id!).maybeSingle();
    sampleNo = s?.sample_no ?? null;
  }
  return { nc: nc as unknown as NcRow, actions: (actions ?? []) as unknown as ActionRow[], sampleNo };
}

/** Active team members for "responsible" pickers (empty when the caller may not list members). */
export async function listMembers(companyId: string): Promise<{ id: string; name: string }[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc('company_members', { p_company_id: companyId });
  return (data ?? [])
    .filter((m) => m.status === 'active')
    .map((m) => ({ id: m.user_id, name: m.full_name || m.email || '—' }));
}

export async function listEbisRecords(companyId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('ebis_records')
    .select('id, sample_id, ebis_reference, transaction_type, transaction_date, status, notes, samples!inner(sample_no, concrete_class, site_name)')
    .eq('company_id', companyId)
    .order('transaction_date', { ascending: false })
    .limit(300);
  if (error) return null;
  return (data ?? []).map((r) => ({
    ...(r as unknown as {
      id: string;
      sample_id: string;
      ebis_reference: string;
      transaction_type: string;
      transaction_date: string;
      status: 'pending' | 'recorded' | 'rejected' | 'cancelled';
      notes: string | null;
    }),
    sample: r.samples as unknown as { sample_no: string; concrete_class: string | null; site_name: string | null },
  }));
}

export const SEVERITY_TONE = { minor: 'neutral', major: 'warning', critical: 'danger' } as const;
export const NC_STATUS_TONE = { open: 'danger', investigating: 'warning', action_required: 'warning', closed: 'success', cancelled: 'neutral' } as const;
