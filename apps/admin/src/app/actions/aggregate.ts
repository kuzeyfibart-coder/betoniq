'use server';

import {
  CalculationInputError,
  METHYLENE_BLUE,
  SIEVE_ANALYSIS,
  calculateMethyleneBlue,
  calculateSieveAnalysis,
  combineConformity,
  evaluateMethyleneBlue,
  evaluateSieve,
  evaluateSieveStandard,
  finesCategoriesFor,
  effectiveMbMax,
  gradingCategoriesFor,
  type AggregateLimits,
} from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import {
  aggregateSchema,
  invalidateTestSchema,
  limitsSchema,
  methyleneBlueTestSchema,
  parseSizeFraction,
  physicalTestSchema,
  sieveTestSchema,
  uuidSchema,
} from '@betoniq/validation';
import { refresh } from 'next/cache';

import { requireActiveCompany } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage } from '@/lib/functions';
import { PHYSICAL_SPECS, type PhysicalSlug } from '@/lib/physical-tests';
import { formFieldErrors, getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

function texts(formData: FormData, key: string): string[] {
  return formData.getAll(key).map((v) => (typeof v === 'string' ? v : ''));
}

async function requireAggregateWriter() {
  const ctx = await requireActiveCompany();
  if (!ctx.permissions.has('aggregate.write')) return { ctx, denied: (await getT())('authErrors.forbidden') };
  return { ctx, denied: null };
}

async function calcError(error: unknown): Promise<FormState> {
  const t = await getT();
  if (error instanceof CalculationInputError) {
    return { status: 'error', message: t(`aggregate.calc.${error.code}` as MessageKey) };
  }
  throw error;
}

// ---------------------------------------------------------------------------
// Aggregate cards
// ---------------------------------------------------------------------------
function parseAggregate(formData: FormData) {
  return aggregateSchema.safeParse({
    name: text(formData, 'name'),
    supplier_name: text(formData, 'supplier_name'),
    quarry_location: text(formData, 'quarry_location'),
    material_type: text(formData, 'material_type'),
    size_lower: text(formData, 'size_lower'),
    size_upper: text(formData, 'size_upper'),
    plant_id: text(formData, 'plant_id'),
    test_interval_days: text(formData, 'test_interval_days'),
    notes: text(formData, 'notes'),
  });
}

export async function createAggregateAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const parsed = parseAggregate(formData);
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('aggregate_sources').insert({ ...parsed.data, company_id: ctx.company.company_id });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: (await getT())('aggregate.added', { name: parsed.data.name }) };
}

export async function updateAggregateAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };
  const parsed = parseAggregate(formData);
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('aggregate_sources')
    .update(parsed.data)
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: (await getT())('aggregate.updated') };
}

export async function setAggregateActiveAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };
  const active = formData.get('active') === 'true';
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('aggregate_sources')
    .update({ is_active: active })
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id);
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: (await getT())(active ? 'aggregate.reactivated' : 'aggregate.archivedDone') };
}

export async function saveLimitsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };

  const sizes = texts(formData, 'limit_size');
  const mins = texts(formData, 'limit_min');
  const maxs = texts(formData, 'limit_max');
  const parsed = limitsSchema.safeParse({
    standardGrading: text(formData, 'standard_grading'),
    standardFines: text(formData, 'standard_fines'),
    sieve: sizes.map((size, i) => ({ sizeMm: Number(size), minPassingPct: mins[i] ?? '', maxPassingPct: maxs[i] ?? '' })),
    maxFinesPct: text(formData, 'max_fines'),
    maxMbValue: text(formData, 'max_mb'),
  });
  if (!parsed.success) {
    const errors = await formFieldErrors(parsed.error.issues);
    return { status: 'error', message: Object.values(errors)[0], fieldErrors: errors };
  }

  // The chosen standard categories must fit the aggregate's d/D fraction.
  const supabaseRead = await createSupabaseServerClient();
  const { data: card } = await supabaseRead
    .from('aggregate_sources')
    .select('size_fraction')
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id)
    .maybeSingle();
  const fraction = parseSizeFraction(card?.size_fraction);
  const t = await getT();
  if (parsed.data.standardGrading && (!fraction || !gradingCategoriesFor(fraction.lower, fraction.upper).includes(parsed.data.standardGrading))) {
    return { status: 'error', message: t('aggregate.v.standardNotForFraction') };
  }
  if (parsed.data.standardFines && (!fraction || !finesCategoriesFor(fraction.lower).includes(parsed.data.standardFines))) {
    return { status: 'error', message: t('aggregate.v.standardNotForFraction') };
  }

  const limits: AggregateLimits = {
    standardGrading: parsed.data.standardGrading,
    standardFines: parsed.data.standardFines,
    sieve: parsed.data.sieve.filter((r) => r.minPassingPct !== null || r.maxPassingPct !== null),
    maxFinesPct: parsed.data.maxFinesPct,
    maxMbValue: parsed.data.maxMbValue,
  };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('aggregate_sources')
    .update({ limits })
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id)
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: (await getT())('aggregate.limitsSaved') };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
async function loadAggregate(companyId: string, aggregateId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('aggregate_sources')
    .select('id, plant_id, limits, size_fraction')
    .eq('id', aggregateId)
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .maybeSingle();
  return data ? { ...data, limits: (data.limits ?? {}) as AggregateLimits, fraction: parseSizeFraction(data.size_fraction) } : null;
}

async function methodId(code: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from('test_methods').select('id').is('company_id', null).eq('code', code).maybeSingle();
  return data?.id ?? null;
}

export async function saveSieveTestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };

  const sizes = texts(formData, 'sieve_size');
  const masses = texts(formData, 'sieve_mass');
  const parsed = sieveTestSchema.safeParse({
    aggregate_id: text(formData, 'aggregate_id'),
    device_id: text(formData, 'device_id'),
    tested_on: text(formData, 'tested_on'),
    sample_ref: text(formData, 'sample_ref'),
    notes: text(formData, 'notes'),
    final: formData.get('final') === 'true',
    dry_mass_g: text(formData, 'dry_mass_g'),
    washed_dry_mass_g: text(formData, 'washed_dry_mass_g'),
    pan_mass_g: text(formData, 'pan_mass_g') || '0',
    // An empty cell means nothing was retained on that sieve.
    retained: sizes.map((size, i) => ({ sizeMm: Number(size), massG: masses[i]?.trim() ? masses[i] : '0' })),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };
  const input = parsed.data;

  const aggregate = await loadAggregate(ctx.company.company_id, input.aggregate_id);
  if (!aggregate) return { status: 'error', fieldErrors: { aggregate_id: (await getT())('aggregate.v.selectAggregate') } };

  let result;
  try {
    result = calculateSieveAnalysis({
      dryMassG: input.dry_mass_g,
      washedDryMassG: input.washed_dry_mass_g,
      panMassG: input.pan_mass_g,
      retained: input.retained,
    });
  } catch (error) {
    return calcError(error);
  }
  const own = evaluateSieve(result, aggregate.limits);
  const standard = evaluateSieveStandard(result, aggregate.limits, aggregate.fraction?.lower ?? null, aggregate.fraction?.upper ?? null);
  const conformity = { conformity: combineConformity(standard, own) };

  const method = await methodId('AGG_SIEVE');
  if (!method) return { status: 'error', message: (await getT())('serverErrors.unavailable') };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('aggregate_tests').insert({
    company_id: ctx.company.company_id,
    plant_id: aggregate.plant_id,
    aggregate_source_id: aggregate.id,
    test_method_id: method,
    device_id: input.device_id,
    sample_ref: input.sample_ref ?? null,
    tested_at: `${input.tested_on}T12:00:00Z`,
    tested_by: ctx.user.id,
    raw_measurements: {
      dry_mass_g: input.dry_mass_g,
      washed_dry_mass_g: input.washed_dry_mass_g,
      pan_mass_g: input.pan_mass_g,
      retained: input.retained,
    },
    // Both checks are frozen with the result, together with the limits used.
    calc_results: { ...result, limits: aggregate.limits, fraction: aggregate.fraction, own, standard },
    calculation_method: SIEVE_ANALYSIS.method,
    calculation_version: SIEVE_ANALYSIS.version,
    calculated_at: new Date().toISOString(),
    conformity: conformity.conformity,
    status: input.final ? 'final' : 'draft',
    notes: input.notes ?? null,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  const t = await getT();
  return { status: 'success', message: t(input.final ? 'aggregate.testSavedFinal' : 'aggregate.testSavedDraft') };
}

export async function saveMethyleneBlueTestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };

  const parsed = methyleneBlueTestSchema.safeParse({
    aggregate_id: text(formData, 'aggregate_id'),
    device_id: text(formData, 'device_id'),
    tested_on: text(formData, 'tested_on'),
    sample_ref: text(formData, 'sample_ref'),
    notes: text(formData, 'notes'),
    final: formData.get('final') === 'true',
    sample_mass_g: text(formData, 'sample_mass_g'),
    dye_volume_ml: text(formData, 'dye_volume_ml'),
  });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };
  const input = parsed.data;

  const aggregate = await loadAggregate(ctx.company.company_id, input.aggregate_id);
  if (!aggregate) return { status: 'error', fieldErrors: { aggregate_id: (await getT())('aggregate.v.selectAggregate') } };

  let result;
  try {
    result = calculateMethyleneBlue({ sampleMassG: input.sample_mass_g, dyeVolumeMl: input.dye_volume_ml });
  } catch (error) {
    return calcError(error);
  }
  const conformity = evaluateMethyleneBlue(result.mbValue, aggregate.limits);

  const method = await methodId('AGG_METHYLENE_BLUE');
  if (!method) return { status: 'error', message: (await getT())('serverErrors.unavailable') };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('aggregate_tests').insert({
    company_id: ctx.company.company_id,
    plant_id: aggregate.plant_id,
    aggregate_source_id: aggregate.id,
    test_method_id: method,
    device_id: input.device_id,
    sample_ref: input.sample_ref ?? null,
    tested_at: `${input.tested_on}T12:00:00Z`,
    tested_by: ctx.user.id,
    raw_measurements: { sample_mass_g: input.sample_mass_g, dye_volume_ml: input.dye_volume_ml },
    calc_results: { ...result, limit: effectiveMbMax(aggregate.limits), failures: conformity.failures },
    calculation_method: METHYLENE_BLUE.method,
    calculation_version: METHYLENE_BLUE.version,
    calculated_at: new Date().toISOString(),
    conformity: conformity.conformity,
    status: input.final ? 'final' : 'draft',
    notes: input.notes ?? null,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  const t = await getT();
  return { status: 'success', message: t(input.final ? 'aggregate.testSavedFinal' : 'aggregate.testSavedDraft') };
}

/** Water absorption / specific gravity, moisture and bulk density share one action; the spec decides the fields and formula. */
/** Oven-dry particle density from the latest valid water-absorption test of an aggregate (or null). */
async function latestParticleDensity(companyId: string, aggregateId: string): Promise<{ density: number; testId: string } | null> {
  const supabase = await createSupabaseServerClient();
  const method = await methodId('AGG_WATER_ABSORPTION');
  if (!method) return null;
  const { data } = await supabase
    .from('aggregate_tests')
    .select('id, calc_results')
    .eq('company_id', companyId)
    .eq('aggregate_source_id', aggregateId)
    .eq('test_method_id', method)
    .neq('status', 'invalidated')
    .is('deleted_at', null)
    .order('tested_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const d = (data?.calc_results as { ovenDryDensity?: unknown } | null)?.ovenDryDensity;
  return data && typeof d === 'number' && d > 0 ? { density: d, testId: data.id } : null;
}

export async function savePhysicalTestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const slug = text(formData, 'kind') as PhysicalSlug;
  const spec = PHYSICAL_SPECS[slug];
  if (!spec) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };

  const common = {
    aggregate_id: text(formData, 'aggregate_id'),
    device_id: text(formData, 'device_id'),
    tested_on: text(formData, 'tested_on'),
    sample_ref: text(formData, 'sample_ref'),
    notes: text(formData, 'notes'),
    final: formData.get('final') === 'true',
  };
  const raw = Object.fromEntries(spec.fields.map((f) => [f.key, text(formData, f.key)]));
  const parsed = physicalTestSchema(spec.fields).safeParse({ ...common, ...raw });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };
  const input = parsed.data as Record<string, unknown> & typeof common & { aggregate_id: string; device_id: string | null; tested_on: string };

  const aggregate = await loadAggregate(ctx.company.company_id, input.aggregate_id);
  if (!aggregate) return { status: 'error', fieldErrors: { aggregate_id: (await getT())('aggregate.v.selectAggregate') } };

  const values = Object.fromEntries(spec.fields.map((f) => [f.key, (input[f.key] as number | null | undefined) ?? null]));
  // Void percentage needs the particle density of the same aggregate. It is optional:
  // without a water-absorption test the bulk density is stored on its own.
  let particle: { density: number; testId: string } | null = null;
  if (spec.slug === 'bulk-density') particle = await latestParticleDensity(ctx.company.company_id, aggregate.id);
  let computed;
  try {
    computed = spec.compute(values, particle?.density ?? null);
  } catch (error) {
    const t = await getT();
    if (error instanceof CalculationInputError) return { status: 'error', message: t(`labTests.calc.${error.code}` as MessageKey) };
    throw error;
  }

  const method = await methodId(spec.code);
  if (!method) return { status: 'error', message: (await getT())('serverErrors.unavailable') };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('aggregate_tests').insert({
    company_id: ctx.company.company_id,
    plant_id: aggregate.plant_id,
    aggregate_source_id: aggregate.id,
    test_method_id: method,
    device_id: input.device_id,
    sample_ref: (input.sample_ref as string | null | undefined) ?? null,
    tested_at: `${input.tested_on}T12:00:00Z`,
    tested_by: ctx.user.id,
    raw_measurements: values as Record<string, number | null>,
    calc_results: particle && computed.calc.voidsPct !== undefined ? { ...computed.calc, particleTestId: particle.testId } : computed.calc,
    calculation_method: spec.method.method,
    calculation_version: spec.method.version,
    calculated_at: new Date().toISOString(),
    // These tests have no limit check yet; they are recorded as results only.
    conformity: 'pending',
    status: input.final ? 'final' : 'draft',
    notes: (input.notes as string | null | undefined) ?? null,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  const t = await getT();
  return { status: 'success', message: t(input.final ? 'aggregate.testSavedFinal' : 'aggregate.testSavedDraft') };
}

export async function finalizeTestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: (await getT())('serverErrors.invalidRequest') };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('aggregate_tests')
    .update({ status: 'final' })
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id)
    .eq('status', 'draft')
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: (await getT())('aggregate.finalized') };
}

export async function invalidateTestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, denied } = await requireAggregateWriter();
  if (denied) return { status: 'error', message: denied };
  const parsed = invalidateTestSchema.safeParse({ id: formData.get('id'), reason: text(formData, 'reason') });
  if (!parsed.success) return { status: 'error', fieldErrors: await formFieldErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('aggregate_tests')
    .update({ status: 'invalidated', invalidation_reason: parsed.data.reason })
    .eq('id', parsed.data.id)
    .eq('company_id', ctx.company.company_id)
    .neq('status', 'invalidated')
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: (await getT())('authErrors.forbidden') };
  refresh();
  return { status: 'success', message: (await getT())('aggregate.invalidated') };
}
