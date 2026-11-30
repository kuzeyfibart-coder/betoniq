-- =====================================================================
-- BetonIQ - Migration 1700: recipes, delivery details and the
-- delivery -> sample link (owner, 2026-12-01).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Production staff record deliveries, so they may also add the customer
-- and the site of a delivery.
-- ---------------------------------------------------------------------
insert into public.role_permissions (role, permission) values
  ('production_operator', 'customers.write'),
  ('production_operator', 'projects.write')
on conflict do nothing;

-- ---------------------------------------------------------------------
-- Recipes (mix designs). Quantities per m3; aggregates reference the
-- company's aggregate cards.
-- aggregates = [{"aggregate_id": "...", "kg": 820}, ...]
-- ---------------------------------------------------------------------
create table public.recipes (
  id                     uuid primary key default gen_random_uuid(),
  company_id             uuid not null references public.companies (id) on delete restrict,
  plant_id               uuid,
  code                   text not null check (char_length(btrim(code)) between 1 and 40),
  name                   text check (name is null or char_length(name) <= 200),
  concrete_class         text not null check (concrete_class ~ '^C[0-9]{1,3}/[0-9]{1,3}$'),
  consistency_class      text check (consistency_class is null or consistency_class ~ '^S[1-5]$'),
  exposure_class         text check (exposure_class is null or char_length(exposure_class) <= 60),
  dmax_mm                numeric(5, 1) check (dmax_mm is null or dmax_mm between 4 and 125),
  cement_type            text check (cement_type is null or char_length(cement_type) <= 60),
  cement_kg              numeric(7, 1) check (cement_kg is null or cement_kg between 0 and 1500),
  water_kg               numeric(7, 1) check (water_kg is null or water_kg between 0 and 600),
  mineral_admixture      text check (mineral_admixture is null or char_length(mineral_admixture) <= 100),
  mineral_admixture_kg   numeric(7, 1) check (mineral_admixture_kg is null or mineral_admixture_kg between 0 and 800),
  chemical_admixture     text check (chemical_admixture is null or char_length(chemical_admixture) <= 100),
  chemical_admixture_kg  numeric(7, 2) check (chemical_admixture_kg is null or chemical_admixture_kg between 0 and 100),
  aggregates             jsonb not null default '[]'::jsonb check (jsonb_typeof(aggregates) = 'array' and jsonb_array_length(aggregates) <= 10),
  notes                  text check (notes is null or char_length(notes) <= 2000),
  is_active              boolean not null default true,
  deleted_at             timestamptz,
  deleted_by             uuid references public.profiles (id) on delete restrict,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  created_by             uuid references public.profiles (id) on delete restrict,
  updated_by             uuid references public.profiles (id) on delete restrict,
  constraint recipes_company_id_id_key unique (company_id, id),
  constraint recipes_company_code_key unique (company_id, code),
  constraint recipes_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict
);
comment on table public.recipes is 'Mix designs per m3. Managed by quality staff (quality.write); visible to staff.';

select private.apply_tenant_policies('recipes', 'quality.write', true);
grant select, insert, update on public.recipes to authenticated;
create trigger tg_10_stamp before insert or update on public.recipes
  for each row execute function private.stamp_row();
create trigger tg_00_no_hard_delete before delete on public.recipes
  for each row execute function private.prevent_hard_delete();
create trigger tg_90_audit after insert or update or delete on public.recipes
  for each row execute function private.audit_row_change();

-- ---------------------------------------------------------------------
-- Deliveries: recipe and site arrival time
-- (delivered_at = departure from the plant, as on the delivery note)
-- ---------------------------------------------------------------------
alter table public.deliveries
  add column recipe_id   uuid,
  add column arrived_at  timestamptz,
  add constraint deliveries_recipe_fk foreign key (company_id, recipe_id)
    references public.recipes (company_id, id) on delete restrict;
create index deliveries_recipe_idx on public.deliveries (recipe_id);

-- ---------------------------------------------------------------------
-- create_sample: when a delivery is given, the sample takes the customer,
-- site, delivery note, plate, class and times from it (one source of truth,
-- so conformity groups are not split by different spellings).
-- ---------------------------------------------------------------------
create or replace function public.create_sample(p_sample jsonb, p_specimens jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id    uuid;
  v_row   jsonb;
  v_no    integer := 0;
  v_i     integer;
  v_count integer;
  v_del   record;
  v_tz    text := 'Europe/Istanbul';
begin
  if jsonb_typeof(p_specimens) <> 'array' or jsonb_array_length(p_specimens) = 0 then
    raise exception 'En az bir numune örneği (küp/silindir) girilmelidir.' using errcode = '23514';
  end if;

  -- Empty record so its fields read as null when no delivery is given.
  select null::uuid as id, null::uuid as plant_id, null::uuid as customer_id, null::uuid as project_id,
         null::text as delivery_no, null::text as truck_plate, null::text as concrete_class, null::text as consistency_class,
         null::timestamptz as delivered_at, null::timestamptz as arrived_at, null::text as customer_name, null::text as site_name
    into v_del;

  if nullif(p_sample ->> 'delivery_id', '') is not null then
    select d.id, d.plant_id, d.customer_id, d.project_id, d.delivery_no, d.truck_plate, d.concrete_class,
           d.consistency_class, d.delivered_at, d.arrived_at, c.name as customer_name, p.name as site_name
      into v_del
      from public.deliveries d
      join public.customers c on c.id = d.customer_id
      left join public.projects p on p.id = d.project_id
     where d.id = (p_sample ->> 'delivery_id')::uuid
       and d.company_id = (p_sample ->> 'company_id')::uuid
       and d.deleted_at is null;
    if not found then
      raise exception 'İrsaliye bulunamadı.' using errcode = 'P0002';
    end if;
  end if;

  insert into public.samples (
    company_id, plant_id, sample_kind, concrete_class, structural_element, sampled_at, sampled_by,
    sampling_location, field_measurements, customer_id, project_id, delivery_id, customer_name, site_name, delivery_note_no,
    truck_plate, truck_departure_time, truck_arrival_time, consistency_class, notes, status)
  values (
    (p_sample ->> 'company_id')::uuid,
    coalesce(v_del.plant_id, nullif(p_sample ->> 'plant_id', '')::uuid),
    'concrete',
    coalesce(v_del.concrete_class, nullif(p_sample ->> 'concrete_class', '')),
    nullif(p_sample ->> 'structural_element', ''),
    (p_sample ->> 'sampled_at')::timestamptz,
    auth.uid(),
    nullif(p_sample ->> 'sampling_location', ''),
    coalesce(p_sample -> 'field_measurements', '{}'::jsonb),
    v_del.customer_id,
    v_del.project_id,
    v_del.id,
    coalesce(v_del.customer_name, nullif(p_sample ->> 'customer_name', '')),
    coalesce(v_del.site_name, nullif(p_sample ->> 'site_name', '')),
    coalesce(v_del.delivery_no, nullif(p_sample ->> 'delivery_note_no', '')),
    coalesce(v_del.truck_plate, nullif(upper(btrim(p_sample ->> 'truck_plate')), '')),
    coalesce((v_del.delivered_at at time zone v_tz)::time, nullif(p_sample ->> 'truck_departure_time', '')::time),
    coalesce((v_del.arrived_at at time zone v_tz)::time, nullif(p_sample ->> 'truck_arrival_time', '')::time),
    coalesce(v_del.consistency_class, nullif(p_sample ->> 'consistency_class', '')),
    nullif(p_sample ->> 'notes', ''),
    'curing')
  returning id into v_id;

  for v_row in select * from jsonb_array_elements(p_specimens) loop
    v_count := (v_row ->> 'count')::integer;
    if v_count is null or v_count < 1 or v_count > 12 then
      raise exception 'Her satırda 1 ile 12 arasında numune örneği olmalıdır.' using errcode = '23514';
    end if;
    for v_i in 1 .. v_count loop
      v_no := v_no + 1;
      insert into public.sample_specimens (company_id, sample_id, specimen_no, specimen_type, planned_test_age_days, curing_method, status)
      values ((p_sample ->> 'company_id')::uuid, v_id, v_no, v_row ->> 'type', (v_row ->> 'age')::integer,
              coalesce(nullif(v_row ->> 'curing', ''), 'water_tank'), 'curing');
    end loop;
  end loop;
  return v_id;
end;
$$;
