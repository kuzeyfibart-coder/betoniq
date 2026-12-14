import 'server-only';

import { fetchAllPages } from '@betoniq/shared';

import { createSupabaseServerClient } from './supabase/server';

export type FreshMeasurements = {
  slump_mm?: number;
  flow_mm?: number;
  concrete_temp_c?: number;
  ambient_temp_c?: number;
  air_content_pct?: number;
  fresh_density_kg_m3?: number;
  site_name?: string;
  delivery_note_no?: string;
  concrete_class?: string;
};

export type SampleRow = {
  id: string;
  sample_no: string;
  plant_id: string | null;
  sampled_at: string;
  concrete_class: string | null;
  customer_name: string | null;
  site_name: string | null;
  delivery_note_no: string | null;
  truck_plate: string | null;
  truck_departure_time: string | null;
  truck_arrival_time: string | null;
  consistency_class: string | null;
  structural_element: string | null;
  sampling_location: string | null;
  status: 'registered' | 'curing' | 'in_testing' | 'completed' | 'cancelled';
  demoulded_at: string | null;
  field_measurements: FreshMeasurements;
  notes: string | null;
};

export type SpecimenRow = {
  id: string;
  sample_id: string;
  specimen_no: number;
  specimen_type: string;
  planned_test_age_days: number | null;
  curing_method: string | null;
  status: 'curing' | 'ready' | 'tested' | 'discarded' | 'lost';
};

export type ResultRow = {
  id: string;
  invalidation_reason?: string | null;
  sample_specimen_id: string | null;
  calc_value: number | null;
  raw_measurements: Record<string, unknown>;
  calc_details: Record<string, unknown> | null;
  status: 'draft' | 'final' | 'invalidated';
};

export type SessionRow = {
  id: string;
  test_age_days: number | null;
  tested_at: string | null;
  status: 'planned' | 'in_progress' | 'completed' | 'approved' | 'cancelled';
  approved_at: string | null;
  notes: string | null;
  results: ResultRow[];
};

const SAMPLE_COLUMNS =
  'id, sample_no, plant_id, sampled_at, concrete_class, customer_name, site_name, delivery_note_no, truck_plate, truck_departure_time, truck_arrival_time, consistency_class, structural_element, sampling_location, status, demoulded_at, field_measurements, notes';

/** Latest samples; `since` (ISO time) keeps only samples taken at or after it. */
export async function listSamples(companyId: string, limit = 100, since?: string): Promise<SampleRow[] | null> {
  const supabase = await createSupabaseServerClient();
  let q = supabase.from('samples').select(SAMPLE_COLUMNS).eq('company_id', companyId).is('deleted_at', null);
  if (since) q = q.gte('sampled_at', since);
  const { data, error } = await q.order('sampled_at', { ascending: false }).limit(limit);
  if (error) return null;
  return (data ?? []) as unknown as SampleRow[];
}

/** Exact number of (not deleted) samples taken at or after `since` (ISO time). */
export async function countSamplesSince(companyId: string, since: string): Promise<number | null> {
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from('samples')
    .select('id', { count: 'exact', head: true })
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .gte('sampled_at', since);
  if (error) return null;
  return count ?? 0;
}

export async function getSample(companyId: string, id: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: sample }, { data: specimens }, { data: sessions }] = await Promise.all([
    supabase.from('samples').select(SAMPLE_COLUMNS).eq('company_id', companyId).eq('id', id).is('deleted_at', null).maybeSingle(),
    supabase
      .from('sample_specimens')
      .select('id, sample_id, specimen_no, specimen_type, planned_test_age_days, curing_method, status')
      .eq('company_id', companyId)
      .eq('sample_id', id)
      .is('deleted_at', null)
      .order('specimen_no'),
    supabase
      .from('test_sessions')
      .select('id, test_age_days, tested_at, status, approved_at, notes, test_results(id, sample_specimen_id, calc_value, raw_measurements, calc_details, status, invalidation_reason)')
      .eq('company_id', companyId)
      .eq('sample_id', id)
      .is('deleted_at', null)
      .order('test_age_days'),
  ]);
  if (!sample) return null;
  return {
    sample: sample as unknown as SampleRow,
    specimens: (specimens ?? []) as unknown as SpecimenRow[],
    sessions: (sessions ?? []).map((s) => ({
      ...(s as unknown as Omit<SessionRow, 'results'>),
      results: ((s as { test_results?: unknown[] }).test_results ?? []).map((r) => ({
        ...(r as ResultRow),
        calc_value: (r as { calc_value: number | string | null }).calc_value === null ? null : Number((r as { calc_value: number | string }).calc_value),
      })),
    })) as SessionRow[],
  };
}

export type DueGroup = {
  sample_id: string;
  sample_no: string;
  sampled_at: string;
  concrete_class: string | null;
  customer_name: string | null;
  site_name: string | null;
  age_days: number;
  due_on: string;
  specimen_count: number;
};

/**
 * Untested specimens grouped per (sample, age), computed in the database so
 * the result is complete however many samples exist. `until` (YYYY-MM-DD)
 * keeps only groups due on or before that day; omit it for everything.
 */
export async function listDueGroups(companyId: string, until?: string): Promise<DueGroup[] | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('due_sample_groups', { p_company_id: companyId, ...(until ? { p_until: until } : {}) });
  if (error) return null;
  return (data ?? []) as unknown as DueGroup[];
}

/** Number of untested specimens (exact count, not limited by page size). */
export async function countPendingSpecimens(companyId: string): Promise<number | null> {
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from('sample_specimens')
    .select('id', { count: 'exact', head: true })
    .eq('company_id', companyId)
    .in('status', ['curing', 'ready'])
    .is('deleted_at', null);
  if (error) return null;
  return count ?? 0;
}

/** Field inspections (standalone fresh concrete checks). */
export async function listFieldInspections(companyId: string, limit = 100) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('field_inspections')
    .select('id, inspected_at, measurements, result, notes, sample_id')
    .eq('company_id', companyId)
    .eq('inspection_type', 'fresh_concrete')
    .is('deleted_at', null)
    .order('inspected_at', { ascending: false })
    .limit(limit);
  if (error) return null;
  return (data ?? []) as unknown as {
    id: string;
    inspected_at: string;
    measurements: FreshMeasurements;
    result: 'pass' | 'fail' | 'observation';
    notes: string | null;
    sample_id: string | null;
  }[];
}

/** "2026-11-30T09:15" in Türkiye time, for datetime-local defaults. */
export function nowLocalInput(): string {
  const d = new Date(Date.now() + 3 * 3600_000);
  return d.toISOString().slice(0, 16);
}

/** Today's date (Türkiye) as YYYY-MM-DD and the request time. */
export function todayTr(): { today: string; now: number } {
  const now = Date.now();
  return { today: new Date(now + 3 * 3600_000).toISOString().slice(0, 10), now };
}

/** Due date (YYYY-MM-DD, Türkiye) for a sampling time + age. */
export function dueOn(sampledAt: string, ageDays: number): string {
  const d = new Date(Date.parse(sampledAt) + 3 * 3600_000);
  d.setUTCDate(d.getUTCDate() + ageDays);
  return d.toISOString().slice(0, 10);
}

export const STATUS_TONE = { registered: 'neutral', curing: 'accent', in_testing: 'warning', completed: 'success', cancelled: 'neutral' } as const;

/** Company rule: maximum plant -> site minutes (null = no warning). */
export async function getMaxTruckMinutes(companyId: string): Promise<number | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from('company_settings').select('max_truck_minutes').eq('company_id', companyId).maybeSingle();
  return (data as { max_truck_minutes?: number | null } | null)?.max_truck_minutes ?? null;
}

/**
 * Samples of the same concrete volume for Çizelge B1.3: same company, concrete
 * class, site and sampling day (Türkiye time). Returns each sample's
 * specimens and results so set results can be evaluated by the caller.
 */
export async function listSameVolume(companyId: string, sample: SampleRow) {
  if (!sample.concrete_class) return [];
  const day = new Date(Date.parse(sample.sampled_at) + 3 * 3600_000).toISOString().slice(0, 10);
  const from = new Date(Date.parse(`${day}T00:00:00+03:00`)).toISOString();
  const to = new Date(Date.parse(`${day}T00:00:00+03:00`) + 86_400_000).toISOString();
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from('samples')
    .select('id, sample_no, sample_specimens(id, specimen_type, planned_test_age_days, status), test_sessions(test_age_days, test_results(sample_specimen_id, calc_value, status))')
    .eq('company_id', companyId)
    .eq('concrete_class', sample.concrete_class)
    .is('deleted_at', null)
    .neq('status', 'cancelled')
    .gte('sampled_at', from)
    .lt('sampled_at', to);
  q = sample.site_name ? q.eq('site_name', sample.site_name) : q.is('site_name', null);
  const { data } = await q;
  return (data ?? []) as unknown as {
    id: string;
    sample_no: string;
    sample_specimens: { id: string; specimen_type: string; planned_test_age_days: number | null; status: string }[];
    test_sessions: { test_age_days: number | null; test_results: { sample_specimen_id: string | null; calc_value: number | string | null; status: string }[] }[];
  }[];
}

/** Samples of the last `days` days with specimens and results (conformity overview). */
export async function listForConformityAll(companyId: string, days = 120) {
  const supabase = await createSupabaseServerClient();
  const from = new Date(Date.now() - days * 86_400_000).toISOString();
  // Pages of 500 (nested rows make big pages heavy); safety cap 10 000 samples.
  const all = await fetchAllPages(
    (a, b) =>
      supabase
        .from('samples')
        .select(
          'id, sample_no, sampled_at, concrete_class, site_name, customer_name, sample_specimens(id, specimen_type, planned_test_age_days, status), test_sessions(test_age_days, test_results(sample_specimen_id, calc_value, status))',
        )
        .eq('company_id', companyId)
        .is('deleted_at', null)
        .neq('status', 'cancelled')
        .gte('sampled_at', from)
        .order('sampled_at', { ascending: false })
        .order('id')
        .range(a, b),
    { pageSize: 500, maxRows: 10_000 },
  );
  if (!all) return null;
  return { rows: all.rows as unknown as import('./conformity').VolumeSample[], truncated: all.truncated };
}

/** Rows only (see listForConformityAll for the "more rows exist" flag). */
export async function listForConformity(companyId: string, days = 120) {
  return (await listForConformityAll(companyId, days))?.rows ?? null;
}
