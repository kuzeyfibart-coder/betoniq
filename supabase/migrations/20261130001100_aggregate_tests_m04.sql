-- =====================================================================
-- BetonIQ - Migration 1100 (Milestone 04, first increment):
-- aggregate limits entered by the user, sieve analysis + methylene blue
-- methods, final-result lock with invalidation reason.
--
-- Limits are NEVER provided by the system: the user enters them on the
-- aggregate card (supplier declaration or own specification).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Aggregate card: limits and how often it should be tested
-- limits = { "sieve": [{"sizeMm": 4, "minPassingPct": 85, "maxPassingPct": 100}, ...],
--            "maxFinesPct": 16, "maxMbValue": 2 }
-- ---------------------------------------------------------------------
alter table public.aggregate_sources
  add column limits jsonb not null default '{}'::jsonb
    check (jsonb_typeof(limits) = 'object' and pg_column_size(limits) <= 8192),
  add column test_interval_days smallint
    check (test_interval_days is null or test_interval_days between 1 and 365);

comment on column public.aggregate_sources.limits is
  'User-entered limits (supplier declaration / own specification). The system never supplies default limits.';

-- ---------------------------------------------------------------------
-- Aggregate tests: "no limits entered" is its own outcome, invalidation reason
-- ---------------------------------------------------------------------
alter table public.aggregate_tests drop constraint aggregate_tests_conformity_check;
alter table public.aggregate_tests add constraint aggregate_tests_conformity_check
  check (conformity in ('pending', 'conforming', 'nonconforming', 'no_limits'));

alter table public.aggregate_tests
  add column invalidation_reason text
    check (invalidation_reason is null or char_length(invalidation_reason) <= 500);

create index aggregate_tests_company_tested_idx on public.aggregate_tests (company_id, tested_at desc);

-- ---------------------------------------------------------------------
-- Methods
-- ---------------------------------------------------------------------
update public.test_methods
   set name = 'Agrega elek analizi ve ince madde',
       raw_schema = '{"fields":[{"key":"dry_mass_g","unit":"g","required":true},{"key":"washed_dry_mass_g","unit":"g","required":true},{"key":"pan_mass_g","unit":"g","required":true},{"key":"retained","type":"array","required":true}]}',
       calculation_method = 'sieve_analysis',
       calculation_version = '1.0.0'
 where company_id is null and code = 'AGG_SIEVE';

-- Fines are now part of the sieve analysis.
update public.test_methods set is_active = false where company_id is null and code = 'AGG_FINES';

insert into public.test_methods (company_id, code, name, standard_reference, category, result_unit, raw_schema, calculation_method, calculation_version)
values (null, 'AGG_METHYLENE_BLUE', 'Agrega metilen mavisi', 'TS EN 933-9', 'aggregate', 'g/kg',
        '{"fields":[{"key":"sample_mass_g","unit":"g","required":true},{"key":"dye_volume_ml","unit":"ml","required":true}]}',
        'methylene_blue', '1.0.0');

-- ---------------------------------------------------------------------
-- Integrity: method must be an aggregate method of this company (or global);
-- a final result can only be invalidated (with a reason), never edited.
-- ---------------------------------------------------------------------
create or replace function private.guard_aggregate_test()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.test_methods m
     where m.id = new.test_method_id
       and m.category = 'aggregate'
       and (m.company_id is null or m.company_id = new.company_id)
  ) then
    raise exception 'Deney metodu bu şirkete ait değil veya agrega deneyi değil.' using errcode = '23503';
  end if;

  if tg_op = 'UPDATE' then
    if old.status = 'invalidated' then
      raise exception 'İptal edilmiş bir agrega deneyi değiştirilemez.' using errcode = '23514';
    end if;
    if old.status = 'final' and (
         new.status <> 'invalidated'
         or (old.raw_measurements, old.calc_results, old.conformity, old.aggregate_source_id, old.test_method_id,
             old.tested_at, old.sampled_at, old.sample_ref, old.plant_id, old.calculation_method,
             old.calculation_version, old.deleted_at)
            is distinct from
            (new.raw_measurements, new.calc_results, new.conformity, new.aggregate_source_id, new.test_method_id,
             new.tested_at, new.sampled_at, new.sample_ref, new.plant_id, new.calculation_method,
             new.calculation_version, new.deleted_at)
       ) then
      raise exception 'Kesinleşmiş bir agrega deneyi değiştirilemez; yalnızca gerekçe yazılarak iptal edilebilir.' using errcode = '23514';
    end if;
  end if;

  if new.status = 'invalidated' and coalesce(btrim(new.invalidation_reason), '') = '' then
    raise exception 'Deney iptal edilirken gerekçe zorunludur.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger tg_05_guard before insert or update on public.aggregate_tests
  for each row execute function private.guard_aggregate_test();
revoke execute on function private.guard_aggregate_test() from public, anon, authenticated;
