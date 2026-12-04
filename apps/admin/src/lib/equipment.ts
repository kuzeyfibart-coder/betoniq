import 'server-only';

import { createSupabaseServerClient } from './supabase/server';

export const DEVICE_TYPES = [
  'compression_machine',
  'scale',
  'thermometer',
  'slump_cone',
  'air_meter',
  'sieve_set',
  'oven',
  'curing_tank',
  'caliper',
  'other',
] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export type CalStatus = 'valid' | 'expiring' | 'expired' | 'none';

export type DeviceView = {
  id: string;
  name: string;
  device_type: DeviceType;
  manufacturer: string | null;
  model: string | null;
  serial_no: string | null;
  asset_tag: string | null;
  calibration_interval_months: number | null;
  last_calibrated_on: string | null;
  calibration_due_on: string | null;
  status: 'active' | 'out_of_service' | 'retired';
  notes: string | null;
  cal: CalStatus;
};

export type CalibrationView = {
  id: string;
  calibrated_on: string;
  due_on: string;
  certificate_no: string | null;
  provider: string | null;
  result: 'pass' | 'adjusted' | 'fail';
  notes: string | null;
};

const COLUMNS =
  'id, name, device_type, manufacturer, model, serial_no, asset_tag, calibration_interval_months, last_calibrated_on, calibration_due_on, status, notes';

export const CAL_TONE: Record<CalStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  valid: 'success',
  expiring: 'warning',
  expired: 'danger',
  none: 'neutral',
};

/** Calibration state of a device on `today` (YYYY-MM-DD, Türkiye). */
export function calStatus(dueOn: string | null, today: string): CalStatus {
  if (!dueOn) return 'none';
  if (dueOn < today) return 'expired';
  const soon = new Date(Date.parse(`${today}T12:00:00Z`) + 30 * 86_400_000).toISOString().slice(0, 10);
  return dueOn <= soon ? 'expiring' : 'valid';
}

function toView(row: Record<string, unknown>, today: string): DeviceView {
  const r = row as unknown as Omit<DeviceView, 'cal'>;
  return { ...r, cal: calStatus(r.calibration_due_on, today) };
}

export async function listDevices(companyId: string, today: string): Promise<DeviceView[] | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('devices')
    .select(COLUMNS)
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .order('status')
    .order('name');
  if (error) return null;
  return (data ?? []).map((d) => toView(d, today));
}

export async function getDevice(companyId: string, id: string, today: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: device }, { data: cals }] = await Promise.all([
    supabase.from('devices').select(COLUMNS).eq('company_id', companyId).eq('id', id).is('deleted_at', null).maybeSingle(),
    supabase
      .from('device_calibrations')
      .select('id, calibrated_on, due_on, certificate_no, provider, result, notes')
      .eq('company_id', companyId)
      .eq('device_id', id)
      .order('calibrated_on', { ascending: false })
      .limit(100),
  ]);
  if (!device) return null;
  return { device: toView(device, today), calibrations: (cals ?? []) as CalibrationView[] };
}

/** Active equipment for the "equipment used" select of a test form. */
export type DeviceOption = { id: string; label: string; cal: CalStatus; dueOn: string | null };

export async function listDeviceOptions(companyId: string, today: string, types?: readonly DeviceType[]): Promise<DeviceOption[]> {
  const supabase = await createSupabaseServerClient();
  let q = supabase.from('devices').select('id, name, device_type, calibration_due_on').eq('company_id', companyId).eq('status', 'active').is('deleted_at', null).order('name');
  if (types?.length) q = q.in('device_type', [...types]);
  const { data } = await q;
  return (data ?? []).map((d) => ({ id: d.id, label: d.name, cal: calStatus(d.calibration_due_on, today), dueOn: d.calibration_due_on }));
}

/** Names of the devices of some tests (for result lists). */
export async function deviceNames(companyId: string, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from('devices').select('id, name').eq('company_id', companyId).in('id', unique);
  return new Map((data ?? []).map((d) => [d.id, d.name]));
}
