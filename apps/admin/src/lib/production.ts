import 'server-only';

import { createSupabaseServerClient } from './supabase/server';

export type CustomerRow = { id: string; name: string; is_active: boolean; phone: string | null; contact_name: string | null; projects: { id: string; name: string; address: string | null; building_inspection_firm: string | null }[] };

export async function listCustomers(companyId: string): Promise<CustomerRow[] | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('customers')
    .select('id, name, is_active, phone, contact_name, projects(id, name, address, building_inspection_firm, deleted_at)')
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .order('name');
  if (error) return null;
  return (data ?? []).map((c) => ({
    ...(c as unknown as CustomerRow),
    projects: ((c as { projects?: (CustomerRow['projects'][number] & { deleted_at: string | null })[] }).projects ?? [])
      .filter((p) => !p.deleted_at)
      .sort((a, b) => a.name.localeCompare(b.name, 'tr')),
  }));
}

export type RecipeRow = {
  id: string;
  code: string;
  name: string | null;
  concrete_class: string;
  consistency_class: string | null;
  exposure_class: string | null;
  dmax_mm: number | null;
  cement_type: string | null;
  cement_kg: number | null;
  water_kg: number | null;
  mineral_admixture: string | null;
  mineral_admixture_kg: number | null;
  chemical_admixture: string | null;
  chemical_admixture_kg: number | null;
  aggregates: { aggregate_id: string; kg: number }[];
  notes: string | null;
  is_active: boolean;
};

export async function listRecipes(companyId: string): Promise<RecipeRow[] | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('recipes')
    .select(
      'id, code, name, concrete_class, consistency_class, exposure_class, dmax_mm, cement_type, cement_kg, water_kg, mineral_admixture, mineral_admixture_kg, chemical_admixture, chemical_admixture_kg, aggregates, notes, is_active',
    )
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .order('is_active', { ascending: false })
    .order('code');
  if (error) return null;
  return (data ?? []).map((r) => ({
    ...(r as unknown as RecipeRow),
    dmax_mm: r.dmax_mm === null ? null : Number(r.dmax_mm),
    cement_kg: r.cement_kg === null ? null : Number(r.cement_kg),
    water_kg: r.water_kg === null ? null : Number(r.water_kg),
    mineral_admixture_kg: r.mineral_admixture_kg === null ? null : Number(r.mineral_admixture_kg),
    chemical_admixture_kg: r.chemical_admixture_kg === null ? null : Number(r.chemical_admixture_kg),
    aggregates: (r.aggregates ?? []) as RecipeRow['aggregates'],
  }));
}

export type DeliveryRow = {
  id: string;
  delivery_no: string;
  delivered_at: string;
  arrived_at: string | null;
  concrete_class: string | null;
  consistency_class: string | null;
  truck_plate: string | null;
  driver_name: string | null;
  quantity_m3: number | null;
  pump_used: boolean | null;
  customer: { name: string };
  project: { name: string } | null;
  recipe: { code: string } | null;
  samples: { id: string; sample_no: string }[];
};

/** Deliveries between two ISO instants (default: the last 7 days). */
export async function listDeliveries(companyId: string, fromIso: string, toIso: string): Promise<DeliveryRow[] | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('deliveries')
    .select(
      'id, delivery_no, delivered_at, arrived_at, concrete_class, consistency_class, truck_plate, driver_name, quantity_m3, pump_used, customers!inner(name), projects(name), recipes(code), samples(id, sample_no)',
    )
    .eq('company_id', companyId)
    .is('deleted_at', null)
    .gte('delivered_at', fromIso)
    .lt('delivered_at', toIso)
    .order('delivered_at', { ascending: false })
    .limit(500);
  if (error) return null;
  return (data ?? []).map((d) => ({
    ...(d as unknown as Omit<DeliveryRow, 'customer' | 'project' | 'recipe'>),
    quantity_m3: d.quantity_m3 === null ? null : Number(d.quantity_m3),
    customer: d.customers as unknown as { name: string },
    project: (d.projects as unknown as { name: string } | null) ?? null,
    recipe: (d.recipes as unknown as { code: string } | null) ?? null,
    samples: (d.samples as unknown as { id: string; sample_no: string }[]) ?? [],
  }));
}

/** "08:40" in Türkiye time from an ISO instant. */
export function trTime(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(Date.parse(iso) + 3 * 3600_000).toISOString().slice(11, 16);
}
