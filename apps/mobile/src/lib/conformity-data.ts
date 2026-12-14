import { SITE_ACCEPTANCE, volumes, type GroupResult, type Volume, type VolumeSample } from '@betoniq/calculations';

import { requireSupabase } from './supabase';

/** Standard reference stored with every decision (same text as the web app). */
export const CONFORMITY_STANDARD_REF = 'TS 13515 Ek B1';

export type SavedDecision = {
  decision: 'conforming' | 'nonconforming';
  evaluated_at: string;
  fcm: number | null;
  n: number | null;
};

/** Concrete volumes of the last `days` days, evaluated per TS 13515 Ek B1 (same query as the Uygunluk screen). */
export async function fetchVolumes(companyId: string, days = 120): Promise<Volume[] | null> {
  const from = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data, error } = await requireSupabase()
    .from('samples')
    .select(
      'id, sample_no, sampled_at, concrete_class, site_name, customer_name, sample_specimens(id, specimen_type, planned_test_age_days, status), test_sessions(test_age_days, test_results(sample_specimen_id, calc_value, status))',
    )
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .neq('status', 'cancelled')
    .gte('sampled_at', from)
    .order('sampled_at', { ascending: false })
    .limit(1500);
  if (error) return null;
  return volumes((data ?? []) as unknown as VolumeSample[]);
}

/** The current approved decision of every volume, by group key. */
export async function fetchDecisions(companyId: string): Promise<Map<string, SavedDecision> | null> {
  const { data, error } = await requireSupabase()
    .from('conformity_evaluations')
    .select('group_key, decision, evaluated_at, results')
    .eq('company_id', companyId)
    .eq('status', 'current')
    .order('evaluated_at', { ascending: false })
    .limit(5000);
  if (error) return null;
  return new Map(
    (data ?? []).map((r) => {
      const res = (r.results ?? {}) as { fcm?: number | null; n?: number | null };
      return [r.group_key, { decision: r.decision as SavedDecision['decision'], evaluated_at: r.evaluated_at, fcm: res.fcm ?? null, n: res.n ?? null }];
    }),
  );
}

const round1 = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);

/** True when the volume's current calculation differs from its recorded decision. */
export function decisionChanged(saved: SavedDecision, group: GroupResult | null): boolean {
  if (!group || group.conformity === 'no_data') return true;
  return saved.decision !== group.conformity || saved.n !== group.n || round1(saved.fcm) !== round1(group.fcm);
}

/** Volumes with a calculable result and no (or an outdated) approved decision. */
export function awaitingDecision(list: Volume[], saved: Map<string, SavedDecision>): Volume[] {
  return list.filter((v) => v.group && v.group.conformity !== 'no_data' && v.fck !== null && (!saved.get(v.key) || decisionChanged(saved.get(v.key)!, v.group)));
}

export type ApproveResult = { ok: true; nonconforming: boolean } | { ok: false; reason: 'changed' | 'notReady' | 'error'; message?: string };

/**
 * Records the decision of one volume. The volume is calculated again from the database just
 * before saving; if it no longer matches what the person saw, nothing is saved.
 */
export async function approveVolume(companyId: string, shown: Volume): Promise<ApproveResult> {
  const fresh = (await fetchVolumes(companyId))?.find((v) => v.key === shown.key) ?? null;
  const g = fresh?.group;
  if (!fresh || !g || g.conformity === 'no_data' || fresh.fck === null) return { ok: false, reason: 'notReady' };
  const was = shown.group;
  if (!was || was.conformity !== g.conformity || was.n !== g.n || round1(was.fcm) !== round1(g.fcm)) return { ok: false, reason: 'changed' };
  const { error } = await requireSupabase().rpc('approve_conformity', {
    p_company_id: companyId,
    p_group_key: fresh.key,
    p_eval_day: fresh.day,
    p_concrete_class: fresh.concreteClass,
    p_site_name: fresh.site ?? '',
    p_customer_name: fresh.customer ?? '',
    p_fck: fresh.fck,
    p_standard_ref: CONFORMITY_STANDARD_REF,
    p_method: SITE_ACCEPTANCE.method,
    p_method_version: SITE_ACCEPTANCE.version,
    p_input: fresh.samples.map((s) => ({ sample_id: s.id, sample_no: s.no, fci: s.result28?.fci ?? null, valid: s.result28?.valid ?? false, waiting: s.waiting })),
    p_results: { ...g, fck: fresh.fck },
    p_decision: g.conformity,
    p_note: '',
  });
  if (error) return { ok: false, reason: 'error', message: error.message };
  return { ok: true, nonconforming: g.conformity === 'nonconforming' };
}
