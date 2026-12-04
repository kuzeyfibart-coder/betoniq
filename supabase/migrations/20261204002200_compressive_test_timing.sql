-- Compressive tests are only accepted at their planned age.
--  * not in the future (5 minutes of clock slack),
--  * not earlier than the planned time (sampled_at + age days) minus a tolerance.
-- The tolerance is one constant below. It is an owner-verified value
-- (see docs/STANDARDS.md); change it here and nowhere else.
-- Rollback: re-apply the previous definition of public.record_compressive_tests
-- from 20261204002100_conformity_calibration_tests.sql.

create or replace function public.record_compressive_tests(
  p_sample_id  uuid,
  p_age_days   integer,
  p_tested_at  timestamptz,
  p_method     text,
  p_version    text,
  p_results    jsonb,
  p_notes      text default null,
  p_device_id  uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c_early_tolerance constant interval := interval '8 hours';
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
  if p_tested_at > now() + interval '5 minutes' then
    raise exception 'Kırım zamanı gelecekte olamaz.' using errcode = '23514';
  end if;
  if p_tested_at < v_sample.sampled_at + make_interval(days => p_age_days) - c_early_tolerance then
    raise exception 'Bu kırım henüz vakti gelmedi: planlanan yaştan çok erken girilemez.' using errcode = '23514';
  end if;
  select id into v_method from public.test_methods where company_id is null and code = 'CONC_COMPRESSIVE';

  insert into public.test_sessions (company_id, plant_id, sample_id, test_method_id, device_id, test_age_days, planned_on, tested_at, tested_by, status, notes)
  values (v_sample.company_id, v_sample.plant_id, v_sample.id, v_method, p_device_id, p_age_days,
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
revoke execute on function public.record_compressive_tests(uuid, integer, timestamptz, text, text, jsonb, text, uuid) from public, anon;
grant execute on function public.record_compressive_tests(uuid, integer, timestamptz, text, text, jsonb, text, uuid) to authenticated;
