import 'server-only';

import type { AggregateLimits, SieveResult } from '@betoniq/calculations';

import { deviceNames } from './equipment';
import { createSupabaseServerClient } from './supabase/server';

export type AggregateView = {
  id: string;
  name: string;
  supplier_name: string | null;
  quarry_location: string | null;
  material_type: string;
  size_fraction: string | null;
  plant_id: string | null;
  is_active: boolean;
  limits: AggregateLimits;
  test_interval_days: number | null;
  notes: string | null;
};

export type TestCode = 'AGG_SIEVE' | 'AGG_METHYLENE_BLUE' | 'AGG_WATER_ABSORPTION' | 'AGG_MOISTURE' | 'AGG_BULK_DENSITY';

export type SieveRaw = { dry_mass_g: number; washed_dry_mass_g: number; pan_mass_g: number; retained: { sizeMm: number; massG: number }[] };
export type MbRaw = { sample_mass_g: number; dye_volume_ml: number };

export type TestView = {
  id: string;
  code: TestCode;
  aggregate_source_id: string;
  aggregate_name: string;
  size_fraction: string | null;
  tested_at: string | null;
  sample_ref: string | null;
  status: 'draft' | 'final' | 'invalidated';
  conformity: 'pending' | 'conforming' | 'nonconforming' | 'no_limits';
  invalidation_reason: string | null;
  notes: string | null;
  /** Equipment used and whether a calibration was valid on the test day. */
  device_name: string | null;
  calibrated: boolean | null;
  raw: SieveRaw | MbRaw | Record<string, number | null>;
  calc: (SieveResult & { failures?: unknown[] }) | { mbValue: number; limit?: number | null; failures?: unknown[] } | Record<string, number> | null;
};

const AGGREGATE_COLUMNS =
  'id, name, supplier_name, quarry_location, material_type, size_fraction, plant_id, is_active, limits, test_interval_days, notes';

export async function listAggregates(companyId: string): Promise<AggregateView[] | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('aggregate_sources')
    .select(AGGREGATE_COLUMNS)
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .order('is_active', { ascending: false })
    .order('name');
  if (error) return null;
  return (data ?? []).map((a) => ({ ...a, limits: (a.limits ?? {}) as AggregateLimits }));
}

export async function getAggregate(companyId: string, id: string): Promise<AggregateView | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('aggregate_sources')
    .select(AGGREGATE_COLUMNS)
    .eq('company_id', companyId)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  return data ? { ...data, limits: (data.limits ?? {}) as AggregateLimits } : null;
}

export async function listTests(
  companyId: string,
  opts: { code?: TestCode; aggregateId?: string; limit?: number } = {},
): Promise<TestView[] | null> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from('aggregate_tests')
    .select(
      'id, aggregate_source_id, device_id, calibration_id, tested_at, sample_ref, status, conformity, invalidation_reason, notes, raw_measurements, calc_results, test_methods!inner(code), aggregate_sources!inner(name, size_fraction)',
    )
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .order('tested_at', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(opts.limit ?? 50);
  if (opts.code) query = query.eq('test_methods.code', opts.code);
  if (opts.aggregateId) query = query.eq('aggregate_source_id', opts.aggregateId);
  const { data, error } = await query;
  if (error) return null;
  const names = await deviceNames(companyId, (data ?? []).map((r) => r.device_id).filter((x): x is string => Boolean(x)));
  return (data ?? []).map((r) => {
    const method = r.test_methods as unknown as { code: TestCode };
    const source = r.aggregate_sources as unknown as { name: string; size_fraction: string | null };
    return {
      id: r.id,
      code: method.code,
      aggregate_source_id: r.aggregate_source_id,
      aggregate_name: source.name,
      size_fraction: source.size_fraction,
      tested_at: r.tested_at,
      sample_ref: r.sample_ref,
      status: r.status as TestView['status'],
      conformity: r.conformity as TestView['conformity'],
      invalidation_reason: r.invalidation_reason,
      notes: r.notes,
      device_name: r.device_id ? (names.get(r.device_id) ?? null) : null,
      calibrated: r.device_id ? r.calibration_id !== null : null,
      raw: r.raw_measurements as unknown as TestView['raw'],
      calc: r.calc_results as unknown as TestView['calc'],
    };
  });
}

/** "0-4" -> "0/4" */
export function fractionLabel(value: string | null | undefined): string | null {
  return value ? value.replace('-', '/') : null;
}

/** Shape passed to client components (plain JSON). */
export function toClientTest(test: TestView) {
  return {
    id: test.id,
    code: test.code,
    aggregate_source_id: test.aggregate_source_id,
    aggregate_name: test.aggregate_name,
    fraction: fractionLabel(test.size_fraction),
    tested_at: test.tested_at,
    sample_ref: test.sample_ref,
    status: test.status,
    conformity: test.conformity,
    invalidation_reason: test.invalidation_reason,
    notes: test.notes,
    device_name: test.device_name,
    calibrated: test.calibrated,
    raw: test.raw as unknown as Record<string, unknown>,
    calc: test.calc as unknown as Record<string, unknown> | null,
  };
}

export function toAggregateOption(a: AggregateView) {
  const fraction = fractionLabel(a.size_fraction);
  const upper = a.size_fraction ? Number(a.size_fraction.split('-')[1]) : null;
  const lower = a.size_fraction ? Number(a.size_fraction.split('-')[0]) : null;
  return {
    id: a.id,
    label: fraction ? `${a.name} (${fraction})` : a.name,
    upper: upper !== null && Number.isFinite(upper) ? upper : null,
    lower: lower !== null && Number.isFinite(lower) ? lower : null,
    limits: a.limits,
  };
}

export async function listPlantOptions(companyId: string): Promise<{ id: string; name: string }[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from('plants').select('id, name').eq('company_id', companyId).eq('is_active', true).order('name');
  return data ?? [];
}

/** Request time for "overdue" checks (server components render once per request). */
export function requestTime(): number {
  return Date.now();
}

/** "0-4" -> { d: 0, D: 4 } */
export function parseFraction(value: string | null | undefined): { d: number; D: number } | null {
  const m = value ? /^([0-9.]+)-([0-9.]+)$/.exec(value) : null;
  return m ? { d: Number(m[1]), D: Number(m[2]) } : null;
}
