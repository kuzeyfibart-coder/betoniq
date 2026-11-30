-- =====================================================================
-- BetonIQ - Migration 1300: samples, field control and laboratory
-- (first web increment).
--
-- Customer / site / delivery note are kept as plain text on the sample for
-- now, so field staff without customers.write can register samples. They
-- will be linked to customer and delivery records in the delivery module.
-- =====================================================================
alter table public.samples
  add column customer_name    text check (customer_name is null or char_length(customer_name) <= 300),
  add column site_name        text check (site_name is null or char_length(site_name) <= 300),
  add column delivery_note_no text check (delivery_note_no is null or char_length(delivery_note_no) <= 60);

create index if not exists sample_specimens_sample_idx on public.sample_specimens (sample_id);
create index if not exists test_sessions_sample_idx on public.test_sessions (sample_id);
create index if not exists test_results_session_idx on public.test_results (test_session_id);

update public.test_methods
   set calculation_version = '2.0.0'
 where company_id is null and code = 'CONC_COMPRESSIVE';

-- ---------------------------------------------------------------------
-- Register a sample set and its specimens in ONE transaction.
-- SECURITY INVOKER: row level security of the caller applies to every insert.
-- p_specimens = [{"count": 3, "type": "cube_150", "age": 7}, ...]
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
begin
  if jsonb_typeof(p_specimens) <> 'array' or jsonb_array_length(p_specimens) = 0 then
    raise exception 'En az bir numune örneği (küp/silindir) girilmelidir.' using errcode = '23514';
  end if;

  insert into public.samples (
    company_id, plant_id, sample_kind, concrete_class, structural_element, sampled_at, sampled_by,
    sampling_location, field_measurements, customer_name, site_name, delivery_note_no, notes, status)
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
revoke execute on function public.create_sample(jsonb, jsonb) from public, anon;
grant execute on function public.create_sample(jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- Record the compressive tests of one sample at one age in ONE transaction.
-- Values are calculated by the app (packages/calculations, versioned) and
-- stored with raw readings. SECURITY INVOKER: RLS applies.
-- p_results = [{"specimen_id": "...", "raw": {...}, "value": 36.1, "details": {...}}, ...]
-- ---------------------------------------------------------------------
create or replace function public.record_compressive_tests(
  p_sample_id  uuid,
  p_age_days   integer,
  p_tested_at  timestamptz,
  p_method     text,
  p_version    text,
  p_results    jsonb,
  p_notes      text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sample  public.samples%rowtype;
  v_method  uuid;
  v_session uuid;
  v_row     jsonb;
  v_seq     integer := 0;
begin
  select * into v_sample from public.samples where id = p_sample_id and deleted_at is null;
  if not found then
    raise exception 'Numune bulunamadı.' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_results) <> 'array' or jsonb_array_length(p_results) = 0 then
    raise exception 'En az bir kırım sonucu girilmelidir.' using errcode = '23514';
  end if;
  select id into v_method from public.test_methods where company_id is null and code = 'CONC_COMPRESSIVE';

  insert into public.test_sessions (company_id, plant_id, sample_id, test_method_id, test_age_days, planned_on, tested_at, tested_by, status, notes)
  values (v_sample.company_id, v_sample.plant_id, v_sample.id, v_method, p_age_days,
          (v_sample.sampled_at + make_interval(days => p_age_days))::date, p_tested_at, auth.uid(), 'completed', nullif(p_notes, ''))
  returning id into v_session;

  for v_row in select * from jsonb_array_elements(p_results) loop
    v_seq := v_seq + 1;
    if not exists (
      select 1 from public.sample_specimens sp
       where sp.id = (v_row ->> 'specimen_id')::uuid and sp.sample_id = v_sample.id and sp.status in ('curing', 'ready')
    ) then
      raise exception 'Numune örneği bu numuneye ait değil veya zaten kırılmış.' using errcode = '23514';
    end if;
    insert into public.test_results (company_id, test_session_id, sample_specimen_id, sequence_no, raw_measurements, measured_at,
                                     calc_value, calc_unit, calc_details, calculation_method, calculation_version, calculated_at, status)
    values (v_sample.company_id, v_session, (v_row ->> 'specimen_id')::uuid, v_seq, v_row -> 'raw', p_tested_at,
            (v_row ->> 'value')::numeric, 'MPa', v_row -> 'details', p_method, p_version, now(), 'final');
    update public.sample_specimens set status = 'tested' where id = (v_row ->> 'specimen_id')::uuid;
  end loop;

  update public.samples
     set status = case
                    when not exists (select 1 from public.sample_specimens sp
                                      where sp.sample_id = v_sample.id and sp.deleted_at is null and sp.status in ('curing', 'ready'))
                    then 'completed' else 'in_testing' end
   where id = v_sample.id and status <> 'cancelled';
  return v_session;
end;
$$;
revoke execute on function public.record_compressive_tests(uuid, integer, timestamptz, text, text, jsonb, text) from public, anon;
grant execute on function public.record_compressive_tests(uuid, integer, timestamptz, text, text, jsonb, text) to authenticated;
