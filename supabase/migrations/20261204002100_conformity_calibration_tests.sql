-- =====================================================================
-- BetonIQ - Migration 2100 (owner, 2026-12-04)
--   1. device_calibrations: calibration history of laboratory equipment
--   2. test_sessions / aggregate_tests remember the calibration that was
--      valid when the test was made (calibration_id)
--   3. record_compressive_tests takes the equipment used (p_device_id)
--   4. conformity_evaluations: approved conformity decisions are stored
--   5. new aggregate test methods: moisture, bulk density
--
-- Existing records are untouched: every new column is nullable, new tables
-- start empty. Rollback (if ever needed, before data is entered): drop the
-- two new tables, the two calibration_id columns and the two test_methods
-- rows; restore the old record_compressive_tests signature from
-- migration 1300. All steps are additive.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Calibration history (append-only: a wrong entry is corrected by a
--    newer calibration, never edited or deleted)
-- ---------------------------------------------------------------------
create table public.device_calibrations (
  id             uuid primary key default gen_random_uuid(),
  company_id     uuid not null references public.companies (id) on delete restrict,
  device_id      uuid not null,
  calibrated_on  date not null,
  due_on         date not null,
  certificate_no text check (certificate_no is null or char_length(certificate_no) <= 120),
  provider       text check (provider is null or char_length(provider) <= 200),
  result         text not null default 'pass' check (result in ('pass', 'adjusted', 'fail')),
  notes          text check (notes is null or char_length(notes) <= 2000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references public.profiles (id) on delete restrict,
  updated_by     uuid references public.profiles (id) on delete restrict,
  constraint device_calibrations_company_id_id_key unique (company_id, id),
  constraint device_calibrations_device_fk foreign key (company_id, device_id)
    references public.devices (company_id, id) on delete restrict,
  constraint device_calibrations_dates_check check (due_on >= calibrated_on)
);
comment on table public.device_calibrations is 'Calibration history per device. Append-only; the latest passing record drives devices.last_calibrated_on / calibration_due_on.';
create index device_calibrations_device_idx on public.device_calibrations (company_id, device_id, calibrated_on desc);

select private.apply_tenant_policies('device_calibrations', 'devices.manage');
revoke all on public.device_calibrations from anon, authenticated;
grant select, insert on public.device_calibrations to authenticated;

create trigger tg_10_stamp before insert on public.device_calibrations
  for each row execute function private.stamp_row();
create trigger tg_00_no_hard_delete before delete on public.device_calibrations
  for each row execute function private.prevent_hard_delete();
create trigger tg_90_audit after insert or update or delete on public.device_calibrations
  for each row execute function private.audit_row_change();

-- A new calibration updates the device card: passing -> new dates;
-- failed -> the device is taken out of service.
create or replace function private.apply_calibration()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.result = 'fail' then
    update public.devices set status = 'out_of_service'
     where company_id = new.company_id and id = new.device_id and status = 'active';
  else
    update public.devices
       set last_calibrated_on = new.calibrated_on,
           calibration_due_on = new.due_on
     where company_id = new.company_id and id = new.device_id
       and (last_calibrated_on is null or last_calibrated_on <= new.calibrated_on);
  end if;
  return new;
end;
$$;
create trigger tg_20_apply after insert on public.device_calibrations
  for each row execute function private.apply_calibration();

-- ---------------------------------------------------------------------
-- 2. Tests remember the valid calibration of the equipment they used.
--    An out-of-service or retired device cannot be used; an expired
--    calibration is allowed but leaves calibration_id empty, so reports
--    and the screens can flag the test.
-- ---------------------------------------------------------------------
alter table public.test_sessions   add column calibration_id uuid references public.device_calibrations (id) on delete restrict;
alter table public.aggregate_tests add column calibration_id uuid references public.device_calibrations (id) on delete restrict;

create or replace function private.stamp_calibration()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_day    date := (coalesce(new.tested_at, now()) at time zone 'Europe/Istanbul')::date;
begin
  if new.device_id is null then
    new.calibration_id := null;
    return new;
  end if;
  select status into v_status from public.devices where company_id = new.company_id and id = new.device_id;
  if v_status is distinct from 'active' then
    raise exception 'Seçilen ekipman kullanımda değil (servis dışı veya emekli).' using errcode = '23514';
  end if;
  select c.id into new.calibration_id
    from public.device_calibrations c
   where c.company_id = new.company_id and c.device_id = new.device_id
     and c.result <> 'fail' and c.calibrated_on <= v_day and c.due_on >= v_day
   order by c.calibrated_on desc
   limit 1;
  return new;
end;
$$;
create trigger tg_15_calibration before insert on public.test_sessions
  for each row execute function private.stamp_calibration();
create trigger tg_15_calibration before insert on public.aggregate_tests
  for each row execute function private.stamp_calibration();

-- ---------------------------------------------------------------------
-- 3. Compressive tests record the equipment (new optional parameter)
-- ---------------------------------------------------------------------
drop function public.record_compressive_tests(uuid, integer, timestamptz, text, text, jsonb, text);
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

-- ---------------------------------------------------------------------
-- 4. Approved conformity decisions (TS 13515 Ek B1 volume evaluation).
--    The inputs and every figure of the calculation are frozen with the
--    decision. A newer decision for the same volume supersedes the old
--    one; nothing is deleted. The decision is always taken by a person
--    with lab.approve; the system only proposes it.
-- ---------------------------------------------------------------------
create table public.conformity_evaluations (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies (id) on delete restrict,
  group_key       text not null check (char_length(group_key) between 3 and 300),
  eval_day        date not null,
  concrete_class  text not null check (concrete_class ~ '^C[0-9]{1,3}/[0-9]{1,3}$'),
  site_name       text,
  customer_name   text,
  fck             numeric(5, 1) not null,
  standard_ref    text not null check (char_length(standard_ref) between 2 and 120),
  method          text not null check (method ~ '^[a-z0-9_]{2,60}$'),
  method_version  text not null check (method_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  input           jsonb not null check (jsonb_typeof(input) = 'array' and jsonb_array_length(input) > 0),
  results         jsonb not null check (jsonb_typeof(results) = 'object'),
  decision        text not null check (decision in ('conforming', 'nonconforming')),
  note            text check (note is null or char_length(note) <= 2000),
  status          text not null default 'current' check (status in ('current', 'superseded')),
  evaluated_at    timestamptz not null default now(),
  approved_by     uuid not null references public.profiles (id) on delete restrict,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references public.profiles (id) on delete restrict,
  updated_by      uuid references public.profiles (id) on delete restrict,
  constraint conformity_evaluations_company_id_id_key unique (company_id, id)
);
comment on table public.conformity_evaluations is 'Approved concrete conformity decisions with frozen inputs and calculation results. Only status may change (current -> superseded).';
create unique index conformity_current_key on public.conformity_evaluations (company_id, group_key) where status = 'current';
create index conformity_company_day_idx on public.conformity_evaluations (company_id, eval_day desc);

select private.apply_tenant_policies('conformity_evaluations', 'lab.approve');
revoke all on public.conformity_evaluations from anon, authenticated;
grant select, insert, update on public.conformity_evaluations to authenticated;

create or replace function private.conformity_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'current' and old.status = 'superseded' then
    raise exception 'Eski karar tekrar geçerli yapılamaz.' using errcode = '23514';
  end if;
  if (to_jsonb(new) - 'status' - 'updated_at' - 'updated_by') is distinct from (to_jsonb(old) - 'status' - 'updated_at' - 'updated_by') then
    raise exception 'Uygunluk kararı değiştirilemez; yeni karar kaydedin.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger tg_05_immutable before update on public.conformity_evaluations
  for each row execute function private.conformity_immutable();
create trigger tg_10_stamp before insert or update on public.conformity_evaluations
  for each row execute function private.stamp_row();
create trigger tg_00_no_hard_delete before delete on public.conformity_evaluations
  for each row execute function private.prevent_hard_delete();
create trigger tg_90_audit after insert or update or delete on public.conformity_evaluations
  for each row execute function private.audit_row_change();

create or replace function public.approve_conformity(
  p_company_id     uuid,
  p_group_key      text,
  p_eval_day       date,
  p_concrete_class text,
  p_site_name      text,
  p_customer_name  text,
  p_fck            numeric,
  p_standard_ref   text,
  p_method         text,
  p_method_version text,
  p_input          jsonb,
  p_results        jsonb,
  p_decision       text,
  p_note           text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not private.has_permission(p_company_id, 'lab.approve') then
    raise exception 'Uygunluk kararı verme yetkiniz yok.' using errcode = '42501';
  end if;
  update public.conformity_evaluations set status = 'superseded'
   where company_id = p_company_id and group_key = p_group_key and status = 'current';
  insert into public.conformity_evaluations
    (company_id, group_key, eval_day, concrete_class, site_name, customer_name, fck, standard_ref, method, method_version,
     input, results, decision, note, approved_by)
  values
    (p_company_id, p_group_key, p_eval_day, p_concrete_class, nullif(p_site_name, ''), nullif(p_customer_name, ''), p_fck,
     p_standard_ref, p_method, p_method_version, p_input, p_results, p_decision, nullif(p_note, ''), auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.approve_conformity(uuid, text, date, text, text, text, numeric, text, text, text, jsonb, jsonb, text, text) from public, anon;
grant execute on function public.approve_conformity(uuid, text, date, text, text, text, numeric, text, text, text, jsonb, jsonb, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. New aggregate test methods (water absorption + particle density
--    already exist as AGG_WATER_ABSORPTION)
-- ---------------------------------------------------------------------
insert into public.test_methods (company_id, code, name, standard_reference, category, result_unit, raw_schema, calculation_method, calculation_version)
values
  (null, 'AGG_MOISTURE', 'Agrega nem içeriği', 'TS EN 1097-5', 'aggregate', '%',
   '{"fields":[{"key":"wet_mass_g","unit":"g","required":true},{"key":"dry_mass_g","unit":"g","required":true}]}', 'moisture_content', '1.0.0'),
  (null, 'AGG_BULK_DENSITY', 'Agrega yığın yoğunluğu', 'TS EN 1097-3', 'aggregate', 'kg/m3',
   '{"fields":[{"key":"container_mass_g","unit":"g","required":true},{"key":"filled_mass_g","unit":"g","required":true},{"key":"container_volume_l","unit":"l","required":true}]}', 'bulk_density', '1.0.0')
on conflict do nothing;

-- Trigger functions are never called directly; keep them out of reach of API roles.
revoke execute on function private.apply_calibration() from public, anon, authenticated;
revoke execute on function private.stamp_calibration() from public, anon, authenticated;
revoke execute on function private.conformity_immutable() from public, anon, authenticated;
