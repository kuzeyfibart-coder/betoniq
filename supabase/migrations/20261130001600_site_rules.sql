-- =====================================================================
-- BetonIQ - Migration 1600: specified consistency (slump) class on the
-- sample and the company's maximum truck travel time (warning only).
-- =====================================================================
alter table public.samples
  add column consistency_class text check (consistency_class is null or consistency_class ~ '^S[1-5]$');

alter table public.company_settings
  add column max_truck_minutes smallint check (max_truck_minutes is null or max_truck_minutes between 10 and 600);
comment on column public.company_settings.max_truck_minutes is
  'Warn when plant departure -> site arrival exceeds this many minutes (company rule; null = no warning).';

-- create_sample stores the consistency class too.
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
    sampling_location, field_measurements, customer_name, site_name, delivery_note_no, truck_plate, truck_departure_time, truck_arrival_time, consistency_class, notes, status)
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
    nullif(p_sample ->> 'truck_departure_time', '')::time,
    nullif(p_sample ->> 'truck_arrival_time', '')::time,
    nullif(p_sample ->> 'consistency_class', ''),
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
