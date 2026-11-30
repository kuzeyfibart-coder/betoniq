import 'server-only';

import { createSupabaseServerClient } from './supabase/server';

export type FreshMeasurements = {
  slump_mm?: number;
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
  structural_element: string | null;
  sampling_location: string | null;
  status: 'registered' | 'curing' | 'in_testing' | 'completed' | 'cancelled';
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
  'id, sample_no, plant_id, sampled_at, concrete_class, customer_name, site_name, delivery_note_no, truck_plate, truck_departure_time, truck_arrival_time, structural_element, sampling_location, status, field_measurements, notes';

export async function listSamples(companyId: string, limit = 100): Promise<SampleRow[] | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('samples')
    .select(SAMPLE_COLUMNS)
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .order('sampled_at', { ascending: false })
    .limit(limit);
  if (error) return null;
  return (data ?? []) as unknown as SampleRow[];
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
      .select('id, test_age_days, tested_at, status, approved_at, notes, test_results(id, sample_specimen_id, calc_value, raw_measurements, calc_details, status)')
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

/** Specimens still waiting to be tested, with their samples (for the lab schedule). */
export async function listPendingSpecimens(companyId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('sample_specimens')
    .select('id, sample_id, specimen_no, specimen_type, planned_test_age_days, status, samples!inner(id, sample_no, sampled_at, concrete_class, site_name, customer_name, status, deleted_at)')
    .eq('company_id', companyId)
    .in('status', ['curing', 'ready'])
    .is('deleted_at', null)
    .is('samples.deleted_at', null)
    .limit(1000);
  if (error) return null;
  return (data ?? []).map((r) => {
    const s = r.samples as unknown as Pick<SampleRow, 'id' | 'sample_no' | 'sampled_at' | 'concrete_class' | 'site_name' | 'customer_name' | 'status'>;
    return { ...(r as unknown as SpecimenRow), sample: s };
  });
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
