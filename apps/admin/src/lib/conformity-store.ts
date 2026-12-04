import 'server-only';

import { SITE_ACCEPTANCE, type GroupResult } from '@betoniq/calculations';

import { volumes, type Volume, type VolumeSample } from './conformity';
import { createSupabaseServerClient } from './supabase/server';

/** Standard reference stored with every decision (TS 13515 Ek B1 volume acceptance). */
export const CONFORMITY_STANDARD_REF = 'TS 13515 Ek B1';
export const CONFORMITY_METHOD = SITE_ACCEPTANCE;

export type SavedDecision = {
  id: string;
  decision: 'conforming' | 'nonconforming';
  evaluated_at: string;
  note: string | null;
  fcm: number | null;
  n: number | null;
};

/** The current approved decision of every concrete volume, by group key. */
export async function listSavedDecisions(companyId: string): Promise<Map<string, SavedDecision> | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('conformity_evaluations')
    .select('id, group_key, decision, evaluated_at, note, results')
    .eq('company_id', companyId)
    .eq('status', 'current')
    .order('evaluated_at', { ascending: false })
    .limit(5000);
  if (error) return null;
  return new Map(
    (data ?? []).map((r) => {
      const res = (r.results ?? {}) as { fcm?: number | null; n?: number | null };
      return [
        r.group_key,
        { id: r.id, decision: r.decision as SavedDecision['decision'], evaluated_at: r.evaluated_at, note: r.note, fcm: res.fcm ?? null, n: res.n ?? null },
      ];
    }),
  );
}

/** True when the volume's current calculation differs from its recorded decision. */
export function decisionChanged(saved: SavedDecision, group: GroupResult | null): boolean {
  if (!group || group.conformity === 'no_data') return true;
  const fcm = group.fcm === null ? null : Math.round(group.fcm * 10) / 10;
  const savedFcm = saved.fcm === null ? null : Math.round(saved.fcm * 10) / 10;
  return saved.decision !== group.conformity || saved.n !== group.n || savedFcm !== fcm;
}

/** Splits "2026-11-01|Site|C30/37" (the site may itself contain a bar). */
export function parseGroupKey(key: string): { day: string; site: string | null; concreteClass: string } | null {
  const first = key.indexOf('|');
  const last = key.lastIndexOf('|');
  if (first < 0 || last <= first) return null;
  const day = key.slice(0, first);
  const concreteClass = key.slice(last + 1);
  const site = key.slice(first + 1, last);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^C\d{1,3}\/\d{1,3}$/.test(concreteClass)) return null;
  return { day, site: site === '' ? null : site, concreteClass };
}

/** Loads one concrete volume fresh from the database (never trusts values sent by the browser). */
export async function loadVolume(companyId: string, key: string): Promise<Volume | null> {
  const k = parseGroupKey(key);
  if (!k) return null;
  const from = new Date(Date.parse(`${k.day}T00:00:00+03:00`)).toISOString();
  const to = new Date(Date.parse(`${k.day}T00:00:00+03:00`) + 86_400_000).toISOString();
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from('samples')
    .select(
      'id, sample_no, sampled_at, concrete_class, site_name, customer_name, sample_specimens(id, specimen_type, planned_test_age_days, status), test_sessions(test_age_days, test_results(sample_specimen_id, calc_value, status))',
    )
    .eq('company_id', companyId)
    .eq('concrete_class', k.concreteClass)
    .is('deleted_at', null)
    .neq('status', 'cancelled')
    .gte('sampled_at', from)
    .lt('sampled_at', to);
  q = k.site ? q.eq('site_name', k.site) : q.is('site_name', null);
  const { data, error } = await q;
  if (error) return null;
  return volumes((data ?? []) as unknown as VolumeSample[]).find((v) => v.key === key) ?? null;
}
