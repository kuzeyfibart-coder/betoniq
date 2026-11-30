-- =====================================================================
-- BetonIQ - Migration 1400: truck plate and truck time on the sample
-- (owner's request, 2026-11-30).
-- =====================================================================
alter table public.samples
  add column truck_plate text check (truck_plate is null or char_length(truck_plate) <= 20),
  add column truck_time  time;

comment on column public.samples.truck_time is 'Time on the truck / delivery note (local time), entered on site.';

-- create_sample also stores the truck plate and time.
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
begin
  if jsonb_typeof(p_specimens) <> 'array' or jsonb_array_length(p_specimens) = 0 then
    raise exception 'En az bir numune örneği (küp/silindir) girilmelidir.' using errcode = '23514';
  end if;

  insert into public.samples (
    company_id, plant_id, sample_kind, concrete_class, structural_element, sampled_at, sampled_by,
    sampling_location, field_measurements, customer_name, site_name, delivery_note_no, truck_plate, truck_time, notes, status)
  values (
    (p_sample ->> 'company_id')::uuid,
    nullif(p_sample ->> 'plant_id', '')::uuid,
    'concrete',
    nullif(p_sample ->> 'concrete_class', ''),
    nullif(p_sample ->> 'structural_element', ''),
    (p_sample ->> 'sampled_at')::timestamptz,
    auth.uid(),
    nullif(p_sample ->> 'sampling_location', ''),
    coalesce(p_sample -> 'field_measurements', '{}'::jsonb),
    nullif(p_sample ->> 'customer_name', ''),
    nullif(p_sample ->> 'site_name', ''),
    nullif(p_sample ->> 'delivery_note_no', ''),
    nullif(upper(btrim(p_sample ->> 'truck_plate')), ''),
    nullif(p_sample ->> 'truck_time', '')::time,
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
