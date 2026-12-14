-- =====================================================================
-- BetonIQ - Migration: fix create_sample when a customer / site is chosen
-- but no delivery note number is entered. The record built for that case had
-- unnamed columns, so the insert failed with 'record v_del has no field plant_id'
-- (the app showed 'Islem tamamlanamadi'). Columns are now named.
-- =====================================================================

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
    select null::uuid as id, null::uuid as plant_id, (v_link ->> 'customer_id')::uuid as customer_id, nullif(v_link ->> 'project_id', '')::uuid as project_id,
           null::text as delivery_no, null::text as truck_plate, null::text as concrete_class, null::text as consistency_class,
           null::timestamptz as delivered_at, null::timestamptz as arrived_at,
           (select c.name from public.customers c where c.id = nullif(v_link ->> 'customer_id', '')::uuid) as customer_name,
           (select p.name from public.projects p where p.id = nullif(v_link ->> 'project_id', '')::uuid) as site_name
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

revoke execute on function public.create_sample(jsonb, jsonb) from public, anon;
grant execute on function public.create_sample(jsonb, jsonb) to authenticated;
