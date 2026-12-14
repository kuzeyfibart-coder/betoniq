'use server';

import {
  COMPRESSIVE_STRENGTH,
  CalculationInputError,
  calculateCompressiveStrength,
  roundSlump,
  type SpecimenType,
} from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import { compressiveTestSchema, excludeResultSchema, fieldInspectionSchema, sampleSchema, uuidSchema } from '@betoniq/validation';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireActiveCompany } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage } from '@/lib/functions';
import { formFieldErrors, getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === 'string' ? v : '';
};
const texts = (fd: FormData, key: string) => fd.getAll(key).map((v) => (typeof v === 'string' ? v : ''));

/** Turkish wall-clock "2026-11-30T09:15" -> ISO with the company's offset (Türkiye: +03:00). */
function localToIso(value: string): string {
  return `${value}:00+03:00`;
}

function freshMeasurements(d: {
  slump_mm: number | null;
  flow_mm: number | null;
  concrete_temp_c: number | null;
  ambient_temp_c: number | null;
  air_content_pct: number | null;
  fresh_density: number | null;
}) {
  const m: Record<string, number> = {};
  if (d.slump_mm !== null) m.slump_mm = roundSlump(d.slump_mm);
  // Flow and slump-flow are recorded to the nearest 10 mm (TS EN 12350-5 / -8).
  if (d.flow_mm !== null) m.flow_mm = roundSlump(d.flow_mm);
  if (d.concrete_temp_c !== null) m.concrete_temp_c = d.concrete_temp_c;
  if (d.ambient_temp_c !== null) m.ambient_temp_c = d.ambient_temp_c;
  if (d.air_content_pct !== null) m.air_content_pct = Math.round(d.air_content_pct * 10) / 10;
  if (d.fresh_density !== null) m.fresh_density_kg_m3 = Math.round(d.fresh_density / 10) * 10;
  return m;
}

export async function createSampleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('samples.write')) return { status: 'error', message: t('authErrors.forbidden') };

  const counts = texts(formData, 'plan_count');
  const types = texts(formData, 'plan_type');
  const ages = texts(formData, 'plan_age');
  const curings = texts(formData, 'plan_curing');
  const parsed = sampleSchema.safeParse({
    delivery_id: text(formData, 'delivery_id'),
    sampled_at: text(formData, 'sampled_at'),
    plant_id: text(formData, 'plant_id'),
    concrete_class: text(formData, 'concrete_class'),
    customer_name: text(formData, 'customer_name'),
    site_name: text(formData, 'site_name'),
    delivery_note_no: text(formData, 'delivery_note_no'),
    truck_plate: text(formData, 'truck_plate'),
    truck_departure_time: text(formData, 'truck_departure_time'),
    truck_arrival_time: text(formData, 'truck_arrival_time'),
    consistency_class: text(formData, 'consistency_class'),
    structural_element: text(formData, 'structural_element'),
    sampling_location: text(formData, 'sampling_location'),
    notes: text(formData, 'notes'),
    slump_mm: text(formData, 'slump_mm'),
    flow_mm: text(formData, 'flow_mm'),
    concrete_temp_c: text(formData, 'concrete_temp_c'),
    ambient_temp_c: text(formData, 'ambient_temp_c'),
    air_content_pct: text(formData, 'air_content_pct'),
    fresh_density: text(formData, 'fresh_density'),
    specimens: counts.map((count, i) => ({ count, type: types[i], age: ages[i], curing: curings[i] || 'water_tank' })),
  });
  if (!parsed.success) {
    const errors = await formFieldErrors(parsed.error.issues);
    return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: errors };
  }
  const d = parsed.data;
  // A delivery note is always tied to a customer; without one it would silently not be recorded.
  if (d.delivery_note_no && !d.customer_name) {
    return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: { customer_name: t('samples.v.customerForDelivery') } };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('create_sample', {
    p_sample: {
      company_id: company.company_id,
      delivery_id: d.delivery_id,
      // The delivery is recorded from the sample (only sampled deliveries are entered).
      ...(d.delivery_note_no || d.customer_name
        ? {
            delivery: {
              delivery_no: d.delivery_note_no,
              customer_name: d.customer_name,
              site_name: d.site_name,
              recipe_id: uuidSchema.safeParse(formData.get('recipe_id')).success ? String(formData.get('recipe_id')) : null,
              truck_plate: d.truck_plate,
              departure: d.truck_departure_time,
              arrival: d.truck_arrival_time,
              concrete_class: d.concrete_class,
              consistency_class: d.consistency_class,
            },
          }
        : {}),
      plant_id: d.plant_id,
      concrete_class: d.concrete_class,
      structural_element: d.structural_element,
      sampled_at: localToIso(d.sampled_at),
      sampling_location: d.sampling_location,
      customer_name: d.customer_name,
      site_name: d.site_name,
      delivery_note_no: d.delivery_note_no,
      truck_plate: d.truck_plate,
      truck_departure_time: d.truck_departure_time,
      truck_arrival_time: d.truck_arrival_time,
      consistency_class: d.consistency_class,
      notes: d.notes,
      field_measurements: freshMeasurements(d),
    },
    p_specimens: d.specimens,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  redirect(`/dashboard/samples/${data as string}?created=1`);
}

export async function recordCompressiveTestsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { permissions } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('lab.write')) return { status: 'error', message: t('authErrors.forbidden') };

  const ids = texts(formData, 'specimen_id');
  const parsed = compressiveTestSchema.safeParse({
    sample_id: text(formData, 'sample_id'),
    age_days: Number(text(formData, 'age_days')),
    tested_at: text(formData, 'tested_at'),
    device_id: text(formData, 'device_id'),
    notes: text(formData, 'notes'),
    entries: ids
      // Specimens left empty are not tested now.
      .map((id) => ({
        specimen_id: id,
        load_kn: text(formData, `load_${id}`),
        side_a_mm: text(formData, `a_${id}`),
        side_b_mm: text(formData, `b_${id}`),
        height_mm: text(formData, `h_${id}`),
        mass_g: text(formData, `m_${id}`),
        loading_rate_mpa_s: text(formData, `rate_${id}`),
        lab_temp_c: text(formData, 'lab_temp'),
        failure_ok: formData.get(`fail_${id}`) !== 'unsatisfactory',
      }))
      .filter((e) => e.load_kn.trim() !== ''),
  });
  if (!parsed.success) {
    const errors = await formFieldErrors(parsed.error.issues);
    return { status: 'error', message: Object.values(errors)[0] ?? t('aggregate.fixErrors'), fieldErrors: errors };
  }
  const d = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { data: specimens, error: spError } = await supabase
    .from('sample_specimens')
    .select('id, specimen_type, specimen_no')
    .eq('sample_id', d.sample_id)
    .in(
      'id',
      d.entries.map((e) => e.specimen_id),
    );
  if (spError || !specimens || specimens.length !== d.entries.length) {
    return { status: 'error', message: t('serverErrors.invalidRequest') };
  }
  const typeOf = new Map(specimens.map((s) => [s.id, s.specimen_type as SpecimenType]));

  let results;
  try {
    results = d.entries.map((e) => {
      const r = calculateCompressiveStrength({
        specimenType: typeOf.get(e.specimen_id)!,
        loadKn: e.load_kn,
        sideAMm: e.side_a_mm,
        sideBMm: e.side_b_mm,
        heightMm: e.height_mm,
        massG: e.mass_g,
      });
      return {
        specimen_id: e.specimen_id,
        raw: {
          max_load_kn: e.load_kn,
          side_a_mm: e.side_a_mm,
          side_b_mm: e.side_b_mm,
          height_mm: e.height_mm,
          mass_g: e.mass_g,
          loading_rate_mpa_s: e.loading_rate_mpa_s,
          lab_temp_c: e.lab_temp_c,
          failure_type: e.failure_ok ? 'satisfactory' : 'unsatisfactory',
        },
        value: r.strengthMpa,
        details: r,
      };
    });
  } catch (error) {
    if (error instanceof CalculationInputError) return { status: 'error', message: t(`samples.calc.${error.code}` as MessageKey) };
    throw error;
  }

  const { error } = await supabase.rpc('record_compressive_tests', {
    p_sample_id: d.sample_id,
    p_age_days: d.age_days,
    p_tested_at: localToIso(d.tested_at),
    p_method: COMPRESSIVE_STRENGTH.method,
    p_version: COMPRESSIVE_STRENGTH.version,
    p_results: results,
    p_notes: d.notes ?? undefined,
    p_device_id: d.device_id ?? undefined,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  redirect(`/dashboard/samples/${d.sample_id}?tested=${d.age_days}`);
}

export async function approveSessionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions, user } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('lab.approve')) return { status: 'error', message: t('authErrors.forbidden') };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: t('serverErrors.invalidRequest') };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('test_sessions')
    .update({ status: 'approved', approved_by: user.id, approved_at: new Date().toISOString() })
    .eq('id', id.data)
    .eq('company_id', company.company_id)
    .eq('status', 'completed')
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: t('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: t('samples.approved') };
}

export async function createFieldInspectionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions, user } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('field.write')) return { status: 'error', message: t('authErrors.forbidden') };
  const parsed = fieldInspectionSchema.safeParse({
    inspected_at: text(formData, 'inspected_at'),
    plant_id: text(formData, 'plant_id'),
    site_name: text(formData, 'site_name'),
    delivery_note_no: text(formData, 'delivery_note_no'),
    consistency_class: text(formData, 'consistency_class'),
    concrete_class: text(formData, 'concrete_class'),
    slump_mm: text(formData, 'slump_mm'),
    flow_mm: text(formData, 'flow_mm'),
    concrete_temp_c: text(formData, 'concrete_temp_c'),
    ambient_temp_c: text(formData, 'ambient_temp_c'),
    air_content_pct: text(formData, 'air_content_pct'),
    fresh_density: text(formData, 'fresh_density'),
    result: text(formData, 'result') || 'observation',
    notes: text(formData, 'notes'),
  });
  if (!parsed.success) {
    return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: await formFieldErrors(parsed.error.issues) };
  }
  const d = parsed.data;
  const measurements = {
    ...freshMeasurements(d),
    ...(d.site_name ? { site_name: d.site_name } : {}),
    ...(d.delivery_note_no ? { delivery_note_no: d.delivery_note_no } : {}),
    ...(d.concrete_class ? { concrete_class: d.concrete_class } : {}),
    ...(d.consistency_class ? { consistency_class: d.consistency_class } : {}),
  };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('field_inspections').insert({
    company_id: company.company_id,
    plant_id: d.plant_id,
    inspection_type: 'fresh_concrete',
    inspected_at: localToIso(d.inspected_at),
    inspector_id: user.id,
    measurements,
    result: d.result,
    notes: d.notes,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: t('samples.fieldSaved') };
}

/** Leave one specimen out of the set result, with the reason (TS 13515 Ek B1, B1.2 (6)). */
export async function excludeResultAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('lab.write')) return { status: 'error', message: t('authErrors.forbidden') };
  const parsed = excludeResultSchema.safeParse({ id: formData.get('id'), reason: text(formData, 'reason') });
  if (!parsed.success) {
    const errors = await formFieldErrors(parsed.error.issues);
    return { status: 'error', message: Object.values(errors)[0], fieldErrors: errors };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('test_results')
    .update({ status: 'invalidated', invalidation_reason: parsed.data.reason, change_reason: parsed.data.reason })
    .eq('id', parsed.data.id)
    .eq('company_id', company.company_id)
    .neq('status', 'invalidated')
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: t('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: t('samples.excluded') };
}

/** Record when the specimens left their moulds (TS EN 12390-2). */
export async function setDemouldedAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('samples.write')) return { status: 'error', message: t('authErrors.forbidden') };
  const id = uuidSchema.safeParse(formData.get('id'));
  const local = text(formData, 'demoulded_at');
  if (!id.success || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return { status: 'error', message: t('serverErrors.invalidRequest') };
  const at = localToIso(local);
  if (Date.parse(at) > Date.now() + 5 * 60_000) return { status: 'error', message: t('samples.mould.future') };
  const supabase = await createSupabaseServerClient();
  const { data: sample } = await supabase.from('samples').select('sampled_at').eq('id', id.data).eq('company_id', company.company_id).is('deleted_at', null).maybeSingle();
  if (!sample) return { status: 'error', message: t('authErrors.forbidden') };
  if (Date.parse(at) < Date.parse(sample.sampled_at)) return { status: 'error', message: t('samples.mould.beforeSampling') };
  const { data, error } = await supabase.from('samples').update({ demoulded_at: at }).eq('id', id.data).eq('company_id', company.company_id).select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: t('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: t('samples.mould.saved') };
}

/** Remove a sample saved by mistake (soft delete; refused once crushing results exist). */
export async function deleteSampleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('samples.write')) return { status: 'error', message: t('authErrors.forbidden') };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: t('serverErrors.invalidRequest') };
  const supabase = await createSupabaseServerClient();
  const { data: sample } = await supabase.from('samples').select('id').eq('id', id.data).eq('company_id', company.company_id).is('deleted_at', null).maybeSingle();
  if (!sample) return { status: 'error', message: t('authErrors.forbidden') };
  const { error } = await supabase.rpc('delete_sample', { p_sample_id: id.data });
  if (error) return { status: 'error', message: error.code === '23514' ? t('samples.delete.hasResults') : await dbErrorMessage(error) };
  redirect('/dashboard/samples');
}
