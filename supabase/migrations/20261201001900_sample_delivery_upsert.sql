-- =====================================================================
-- BetonIQ - Migration 1900: a plant issues ~100 delivery notes a day;
-- only the sampled ones are recorded (owner, 2026-12-01). The delivery,
-- customer and site are created/linked FROM the sample entry.
--
-- p_sample.delivery = {
--   "delivery_no": "IRS-77", "customer_name": "...", "site_name": "...",
--   "recipe_id": "...", "truck_plate": "...", "departure": "08:40", "arrival": "09:25"
-- }
-- Customers and sites are matched by name, ignoring case and spaces, so
-- different spellings do not create duplicates (and do not split
-- conformity groups).
-- =====================================================================

create or replace function private.normalize_name(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  -- Turkish letters folded (I/ı/İ, ç, ğ, ö, ş, ü) so "ILICALI" and "ılıcalı" match.
  select nullif(lower(translate(regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g'),
                                'İIıÇçĞğÖöŞşÜü', 'iiiccggoossuu')), '');
$$;

-- Field staff may not hold customers.write / deliveries.write; the sample
-- permission is enough to record the delivery a sample was taken from.
create or replace function private.link_sample_delivery(p_company_id uuid, p_plant_id uuid, p_sampled_at timestamptz, p_delivery jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer uuid;
  v_project  uuid;
  v_delivery uuid;
  v_plant    uuid := p_plant_id;
  v_recipe   public.recipes%rowtype;
  v_day      date := (p_sampled_at at time zone 'Europe/Istanbul')::date;
  v_dep      timestamptz;
  v_arr      timestamptz;
  v_cname    text := nullif(btrim(p_delivery ->> 'customer_name'), '');
  v_sname    text := nullif(btrim(p_delivery ->> 'site_name'), '');
  v_no       text := nullif(btrim(p_delivery ->> 'delivery_no'), '');
begin
  if not private.has_permission(p_company_id, 'samples.write') then
    raise exception 'Bu işlem için yetkiniz yok veya aboneliğiniz salt okunur durumda.' using errcode = '42501';
  end if;

  if v_cname is not null then
    select c.id into v_customer from public.customers c
     where c.company_id = p_company_id and c.deleted_at is null
       and private.normalize_name(c.name) = private.normalize_name(v_cname)
     order by c.created_at limit 1;
    if v_customer is null then
      insert into public.customers (company_id, name, created_by) values (p_company_id, v_cname, auth.uid()) returning id into v_customer;
    end if;
  end if;

  if v_sname is not null and v_customer is not null then
    select p.id into v_project from public.projects p
     where p.company_id = p_company_id and p.customer_id = v_customer and p.deleted_at is null
       and private.normalize_name(p.name) = private.normalize_name(v_sname)
     order by p.created_at limit 1;
    if v_project is null then
      insert into public.projects (company_id, customer_id, name, created_by) values (p_company_id, v_customer, v_sname, auth.uid()) returning id into v_project;
    end if;
  end if;

  if nullif(p_delivery ->> 'recipe_id', '') is not null then
    select * into v_recipe from public.recipes r
     where r.id = (p_delivery ->> 'recipe_id')::uuid and r.company_id = p_company_id and r.deleted_at is null;
  end if;

  if v_no is not null and v_customer is not null then
    if v_plant is null then
      select pl.id into v_plant from public.plants pl where pl.company_id = p_company_id and pl.is_active order by pl.created_at limit 1;
    end if;
    if nullif(p_delivery ->> 'departure', '') is not null then
      v_dep := ((v_day + (p_delivery ->> 'departure')::time) at time zone 'Europe/Istanbul');
    else
      v_dep := p_sampled_at;
    end if;
    if nullif(p_delivery ->> 'arrival', '') is not null then
      v_arr := ((v_day + (p_delivery ->> 'arrival')::time) at time zone 'Europe/Istanbul');
      if v_arr < v_dep then v_arr := v_arr + interval '1 day'; end if;
    end if;

    select d.id into v_delivery from public.deliveries d
     where d.company_id = p_company_id and d.delivery_no = v_no and d.deleted_at is null;
    if v_delivery is null then
      insert into public.deliveries (company_id, plant_id, customer_id, project_id, recipe_id, delivery_no, delivered_at, arrived_at,
                                     concrete_class, consistency_class, truck_plate, status, created_by)
      values (p_company_id, v_plant, v_customer, v_project, v_recipe.id, v_no, v_dep, v_arr,
              coalesce(v_recipe.concrete_class, nullif(p_delivery ->> 'concrete_class', '')),
              coalesce(v_recipe.consistency_class, nullif(p_delivery ->> 'consistency_class', '')),
              nullif(upper(btrim(p_delivery ->> 'truck_plate')), ''), 'delivered', auth.uid())
      returning id into v_delivery;
    end if;
  end if;

  return jsonb_build_object('delivery_id', v_delivery, 'customer_id', v_customer, 'project_id', v_project);
end;
$$;
revoke execute on function private.link_sample_delivery(uuid, uuid, timestamptz, jsonb) from public, anon;
grant execute on function private.link_sample_delivery(uuid, uuid, timestamptz, jsonb) to authenticated;
revoke execute on function private.normalize_name(text) from public, anon;
grant execute on function private.normalize_name(text) to authenticated;

-- create_sample: optional p_sample.delivery object (see above); an existing
-- delivery_id still works.
create or replace function public.create_sample(p_sample jsonb, p_specimens jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id      uuid;
  v_row     jsonb;
  v_no      integer := 0;
  v_i       integer;
  v_count   integer;
  v_del     record;
  v_link    jsonb;
  v_company uuid := (p_sample ->> 'company_id')::uuid;
  v_tz      text := 'Europe/Istanbul';
  v_delivery_id uuid := nullif(p_sample ->> 'delivery_id', '')::uuid;
begin
  if jsonb_typeof(p_specimens) <> 'array' or jsonb_array_length(p_specimens) = 0 then
    raise exception 'En az bir numune örneği (küp/silindir) girilmelidir.' using errcode = '23514';
  end if;

  if jsonb_typeof(p_sample -> 'delivery') = 'object' then
    v_link := private.link_sample_delivery(v_company, nullif(p_sample ->> 'plant_id', '')::uuid,
                                           (p_sample ->> 'sampled_at')::timestamptz, p_sample -> 'delivery');
    v_delivery_id := coalesce(v_delivery_id, nullif(v_link ->> 'delivery_id', '')::uuid);
  end if;

  select null::uuid as id, null::uuid as plant_id, null::uuid as customer_id, null::uuid as project_id,
         null::text as delivery_no, null::text as truck_plate, null::text as concrete_class, null::text as consistency_class,
         null::timestamptz as delivered_at, null::timestamptz as arrived_at, null::text as customer_name, null::text as site_name
    into v_del;

  if v_delivery_id is not null then
    select d.id, d.plant_id, d.customer_id, d.project_id, d.delivery_no, d.truck_plate, d.concrete_class,
           d.consistency_class, d.delivered_at, d.arrived_at, c.name as customer_name, p.name as site_name
      into v_del
      from public.deliveries d
      join public.customers c on c.id = d.customer_id
      left join public.projects p on p.id = d.project_id
     where d.id = v_delivery_id and d.company_id = v_company and d.deleted_at is null;
    if not found then
      raise exception 'İrsaliye bulunamadı.' using errcode = 'P0002';
    end if;
  elsif v_link is not null then
    -- No delivery number: still use the customer / site cards for the names.
    select null::uuid, null::uuid, (v_link ->> 'customer_id')::uuid, nullif(v_link ->> 'project_id', '')::uuid,
           null::text, null::text, null::text, null::text, null::timestamptz, null::timestamptz,
           (select c.name from public.customers c where c.id = nullif(v_link ->> 'customer_id', '')::uuid),
           (select p.name from public.projects p where p.id = nullif(v_link ->> 'project_id', '')::uuid)
      into v_del;
  end if;

  insert into public.samples (
    company_id, plant_id, sample_kind, concrete_class, structural_element, sampled_at, sampled_by,
    sampling_location, field_measurements, customer_id, project_id, delivery_id, customer_name, site_name, delivery_note_no,
    truck_plate, truck_departure_time, truck_arrival_time, consistency_class, notes, status)
  values (
    v_company,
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
      values (v_company, v_id, v_no, v_row ->> 'type', (v_row ->> 'age')::integer,
              coalesce(nullif(v_row ->> 'curing', ''), 'water_tank'), 'curing');
    end loop;
  end loop;
  return v_id;
end;
$$;
