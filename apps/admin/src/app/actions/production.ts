'use server';

import type { Permission } from '@betoniq/shared';
import { customerSchema, deliverySchema, projectSchema, recipeSchema, uuidSchema } from '@betoniq/validation';
import { refresh } from 'next/cache';

import { requireActiveCompany } from '@/lib/auth';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage } from '@/lib/functions';
import { formFieldErrors, getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === 'string' ? v : '';
};

async function guard(permission: Permission) {
  const ctx = await requireActiveCompany();
  const t = await getT();
  return { ctx, t, denied: ctx.permissions.has(permission) ? null : t('authErrors.forbidden') };
}

/** Wall-clock "2026-12-01T08:40" in Türkiye -> ISO. */
const trIso = (v: string) => `${v}:00+03:00`;

export async function createCustomerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, t, denied } = await guard('customers.write');
  if (denied) return { status: 'error', message: denied };
  const parsed = customerSchema.safeParse({ name: text(formData, 'name'), phone: text(formData, 'phone'), contact_name: text(formData, 'contact_name') });
  if (!parsed.success) return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: await formFieldErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('customers').insert({ ...parsed.data, company_id: ctx.company.company_id });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: t('production.customerAdded', { name: parsed.data.name }) };
}

/** "Work finished" / "reopen": the customer and every record stay; it only leaves the lists and suggestions. */
export async function setCustomerActiveAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, t, denied } = await guard('customers.write');
  if (denied) return { status: 'error', message: denied };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: t('serverErrors.invalidRequest') };
  const active = formData.get('active') === 'true';
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('customers')
    .update({ is_active: active })
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id)
    .is('deleted_at', null)
    .select('id');
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  if (!data?.length) return { status: 'error', message: t('serverErrors.invalidRequest') };
  refresh();
  return { status: 'success', message: t(active ? 'production.customerReopened' : 'production.customerFinished') };
}

export async function createProjectAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, t, denied } = await guard('projects.write');
  if (denied) return { status: 'error', message: denied };
  const parsed = projectSchema.safeParse({
    customer_id: text(formData, 'customer_id'),
    name: text(formData, 'name'),
    address: text(formData, 'address'),
    building_inspection_firm: text(formData, 'building_inspection_firm'),
  });
  if (!parsed.success) return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: await formFieldErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('projects').insert({ ...parsed.data, company_id: ctx.company.company_id });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: t('production.siteAdded', { name: parsed.data.name }) };
}

export async function saveRecipeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, t, denied } = await guard('quality.write');
  if (denied) return { status: 'error', message: denied };
  const ids = formData.getAll('agg_id').map(String);
  const kgs = formData.getAll('agg_kg').map(String);
  const parsed = recipeSchema.safeParse({
    code: text(formData, 'code'),
    name: text(formData, 'name'),
    concrete_class: text(formData, 'concrete_class'),
    consistency_class: text(formData, 'consistency_class'),
    exposure_class: text(formData, 'exposure_class'),
    dmax_mm: text(formData, 'dmax_mm'),
    cement_type: text(formData, 'cement_type'),
    cement_kg: text(formData, 'cement_kg'),
    water_kg: text(formData, 'water_kg'),
    mineral_admixture: text(formData, 'mineral_admixture'),
    mineral_admixture_kg: text(formData, 'mineral_admixture_kg'),
    chemical_admixture: text(formData, 'chemical_admixture'),
    chemical_admixture_kg: text(formData, 'chemical_admixture_kg'),
    aggregates: ids.map((id, i) => ({ aggregate_id: id, kg: kgs[i] ?? '' })).filter((a) => a.aggregate_id),
    notes: text(formData, 'notes'),
  });
  if (!parsed.success) return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: await formFieldErrors(parsed.error.issues) };
  const row = { ...parsed.data, aggregates: parsed.data.aggregates.filter((a) => a.kg !== null) };
  const supabase = await createSupabaseServerClient();
  const id = uuidSchema.safeParse(formData.get('id'));
  const { error } = id.success
    ? await supabase.from('recipes').update(row).eq('id', id.data).eq('company_id', ctx.company.company_id)
    : await supabase.from('recipes').insert({ ...row, company_id: ctx.company.company_id });
  if (error) {
    if (/recipes_company_code_key|duplicate/i.test(error.message)) return { status: 'error', fieldErrors: { code: t('production.codeTaken') } };
    return { status: 'error', message: await dbErrorMessage(error) };
  }
  refresh();
  return { status: 'success', message: t('production.recipeSaved', { code: row.code }) };
}

export async function setRecipeActiveAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, t, denied } = await guard('quality.write');
  if (denied) return { status: 'error', message: denied };
  const id = uuidSchema.safeParse(formData.get('id'));
  if (!id.success) return { status: 'error', message: t('serverErrors.invalidRequest') };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('recipes')
    .update({ is_active: formData.get('active') === 'true' })
    .eq('id', id.data)
    .eq('company_id', ctx.company.company_id);
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: t('quality.saved') };
}

export async function createDeliveryAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { ctx, t, denied } = await guard('deliveries.write');
  if (denied) return { status: 'error', message: denied };
  const parsed = deliverySchema.safeParse({
    delivery_no: text(formData, 'delivery_no'),
    departed_at: text(formData, 'departed_at'),
    arrival_time: text(formData, 'arrival_time'),
    plant_id: text(formData, 'plant_id'),
    customer_id: text(formData, 'customer_id'),
    project_id: text(formData, 'project_id'),
    recipe_id: text(formData, 'recipe_id'),
    concrete_class: text(formData, 'concrete_class'),
    consistency_class: text(formData, 'consistency_class'),
    truck_plate: text(formData, 'truck_plate'),
    driver_name: text(formData, 'driver_name'),
    quantity_m3: text(formData, 'quantity_m3'),
    pump_used: formData.get('pump_used') === 'on',
    notes: text(formData, 'notes'),
  });
  if (!parsed.success) return { status: 'error', message: t('aggregate.fixErrors'), fieldErrors: await formFieldErrors(parsed.error.issues) };
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  // Class and consistency come from the recipe unless typed explicitly.
  let concreteClass: string | null = d.concrete_class;
  let consistencyClass: string | null = d.consistency_class;
  if (d.recipe_id && (!concreteClass || !consistencyClass)) {
    const { data: r } = await supabase.from('recipes').select('concrete_class, consistency_class').eq('id', d.recipe_id).maybeSingle();
    concreteClass ??= r?.concrete_class ?? null;
    consistencyClass ??= r?.consistency_class ?? null;
  }
  // Arrival on the same day as departure (next day if it is earlier, i.e. after midnight).
  let arrivedAt: string | null = null;
  if (d.arrival_time) {
    const dep = Date.parse(trIso(d.departed_at));
    let arr = Date.parse(trIso(`${d.departed_at.slice(0, 10)}T${d.arrival_time}`));
    if (arr < dep) arr += 86_400_000;
    arrivedAt = new Date(arr).toISOString();
  }

  const { error } = await supabase.from('deliveries').insert({
    company_id: ctx.company.company_id,
    plant_id: d.plant_id,
    customer_id: d.customer_id,
    project_id: d.project_id,
    recipe_id: d.recipe_id,
    delivery_no: d.delivery_no,
    delivered_at: trIso(d.departed_at),
    arrived_at: arrivedAt,
    concrete_class: concreteClass,
    consistency_class: consistencyClass,
    truck_plate: d.truck_plate?.toUpperCase() ?? null,
    driver_name: d.driver_name,
    quantity_m3: d.quantity_m3,
    pump_used: d.pump_used,
    notes: d.notes,
    status: 'delivered',
  });
  if (error) {
    if (/deliveries_company_no_key|duplicate/i.test(error.message)) return { status: 'error', fieldErrors: { delivery_no: t('production.deliveryNoTaken') } };
    return { status: 'error', message: await dbErrorMessage(error) };
  }
  refresh();
  return { status: 'success', message: t('production.deliverySaved', { no: d.delivery_no }) };
}
