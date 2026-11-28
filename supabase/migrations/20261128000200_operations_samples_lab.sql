-- =====================================================================
-- BetonIQ - Migration 0200: customers/operations, samples, laboratory
-- ---------------------------------------------------------------------
-- Sample model (mandatory distinction):
--   samples           = a sample SET taken from a delivery / pour / client
--   sample_specimens  = individual cubes / cylinders / cores of a sample
--   test_sessions     = a testing occasion of a sample (e.g. 7-day, 28-day)
--   test_results      = individual measurements inside a session
--   sample_events     = append-only history of a sample
-- Raw laboratory measurements (raw_measurements) are stored separately
-- from calculated values (calc_*), together with calculation method+version.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------
create table public.customers (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies (id) on delete restrict,
  customer_type text not null default 'corporate'
                check (customer_type in ('corporate', 'individual', 'public_institution')),
  name          text not null check (char_length(btrim(name)) between 2 and 300),
  tax_number    text check (tax_number is null or tax_number ~ '^[0-9]{10,11}$'),
  tax_office    text check (tax_office is null or char_length(tax_office) <= 120),
  contact_name  text check (contact_name is null or char_length(contact_name) <= 200),
  phone         text check (phone is null or char_length(phone) <= 30),
  email         text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  address       text check (address is null or char_length(address) <= 500),
  city          text check (city is null or char_length(city) <= 80),
  district      text check (district is null or char_length(district) <= 80),
  notes         text check (notes is null or char_length(notes) <= 2000),
  is_active     boolean not null default true,
  deleted_at    timestamptz,
  deleted_by    uuid references public.profiles (id) on delete restrict,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references public.profiles (id) on delete restrict,
  updated_by    uuid references public.profiles (id) on delete restrict,
  constraint customers_company_id_id_key unique (company_id, id)
);
create unique index customers_tax_number_key
  on public.customers (company_id, tax_number)
  where tax_number is not null and deleted_at is null;
create index customers_company_name_idx on public.customers (company_id, name);

alter table public.memberships
  add constraint memberships_customer_fk foreign key (company_id, customer_id)
  references public.customers (company_id, id) on delete restrict;

-- ---------------------------------------------------------------------
-- Projects (construction sites)
-- ---------------------------------------------------------------------
create table public.projects (
  id                       uuid primary key default gen_random_uuid(),
  company_id               uuid not null references public.companies (id) on delete restrict,
  customer_id              uuid not null,
  code                     text check (code is null or char_length(code) <= 40),
  name                     text not null check (char_length(btrim(name)) between 2 and 300),
  address                  text check (address is null or char_length(address) <= 500),
  city                     text check (city is null or char_length(city) <= 80),
  district                 text check (district is null or char_length(district) <= 80),
  parcel_info              text check (parcel_info is null or char_length(parcel_info) <= 200),
  building_permit_no       text check (building_permit_no is null or char_length(building_permit_no) <= 80),
  building_inspection_firm text check (building_inspection_firm is null or char_length(building_inspection_firm) <= 200),
  start_date               date,
  end_date                 date,
  is_active                boolean not null default true,
  deleted_at               timestamptz,
  deleted_by               uuid references public.profiles (id) on delete restrict,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  created_by               uuid references public.profiles (id) on delete restrict,
  updated_by               uuid references public.profiles (id) on delete restrict,
  constraint projects_company_id_id_key unique (company_id, id),
  constraint projects_company_customer_id_key unique (company_id, customer_id, id),
  constraint projects_customer_fk foreign key (company_id, customer_id)
    references public.customers (company_id, id) on delete restrict,
  constraint projects_dates_check check (end_date is null or start_date is null or end_date >= start_date)
);
create unique index projects_code_key on public.projects (company_id, code) where code is not null and deleted_at is null;
create index projects_customer_idx on public.projects (customer_id);

-- ---------------------------------------------------------------------
-- Deliveries (dispatch notes / irsaliye)
-- ---------------------------------------------------------------------
create table public.deliveries (
  id                uuid primary key default gen_random_uuid(),
  company_id        uuid not null references public.companies (id) on delete restrict,
  plant_id          uuid not null,
  customer_id       uuid not null,
  project_id        uuid,
  delivery_no       text not null check (char_length(btrim(delivery_no)) between 1 and 60),
  delivered_at      timestamptz not null,
  concrete_class    text check (concrete_class is null or concrete_class ~ '^C[0-9]{1,3}/[0-9]{1,3}$'),
  consistency_class text check (consistency_class is null or consistency_class ~ '^S[1-5]$'),
  quantity_m3       numeric(8, 2) check (quantity_m3 is null or (quantity_m3 > 0 and quantity_m3 < 1000)),
  truck_plate       text check (truck_plate is null or char_length(truck_plate) <= 20),
  driver_name       text check (driver_name is null or char_length(driver_name) <= 200),
  pump_used         boolean,
  status            text not null default 'delivered'
                    check (status in ('planned', 'dispatched', 'delivered', 'cancelled')),
  notes             text check (notes is null or char_length(notes) <= 2000),
  deleted_at        timestamptz,
  deleted_by        uuid references public.profiles (id) on delete restrict,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid references public.profiles (id) on delete restrict,
  updated_by        uuid references public.profiles (id) on delete restrict,
  constraint deliveries_company_id_id_key unique (company_id, id),
  constraint deliveries_company_no_key unique (company_id, delivery_no),
  constraint deliveries_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint deliveries_customer_fk foreign key (company_id, customer_id)
    references public.customers (company_id, id) on delete restrict,
  -- the project must belong to the same customer of the same company
  constraint deliveries_project_fk foreign key (company_id, customer_id, project_id)
    references public.projects (company_id, customer_id, id) on delete restrict
);
create index deliveries_company_date_idx on public.deliveries (company_id, delivered_at desc);
create index deliveries_plant_idx on public.deliveries (plant_id);
create index deliveries_customer_idx on public.deliveries (customer_id);
create index deliveries_project_idx on public.deliveries (project_id);

-- ---------------------------------------------------------------------
-- Configurable numbering (samples, nonconformities)
-- format tokens: {PREFIX} {YYYY} {YY} {SEQ}
-- ---------------------------------------------------------------------
create table public.number_sequences (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies (id) on delete restrict,
  plant_id      uuid,
  scope         text not null check (scope in ('sample', 'nonconformity')),
  prefix        text not null check (prefix ~ '^[A-Z0-9-]{1,12}$'),
  format        text not null default '{PREFIX}-{YYYY}-{SEQ}'
                check (strpos(format, '{SEQ}') > 0 and char_length(format) <= 60),
  padding       integer not null default 5 check (padding between 1 and 10),
  reset_policy  text not null default 'yearly' check (reset_policy in ('never', 'yearly')),
  current_year  integer,
  current_value bigint not null default 0 check (current_value >= 0),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references public.profiles (id) on delete restrict,
  updated_by    uuid references public.profiles (id) on delete restrict,
  constraint number_sequences_company_id_id_key unique (company_id, id),
  constraint number_sequences_scope_key unique nulls not distinct (company_id, plant_id, scope),
  constraint number_sequences_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict
);
comment on table public.number_sequences is 'Configurable document numbering. A plant-specific row overrides the company-wide row (plant_id is null).';

create or replace function private.next_document_number(p_company_id uuid, p_plant_id uuid, p_scope text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seq   public.number_sequences%rowtype;
  v_tz    text;
  v_year  integer;
  v_value bigint;
  v_num   text;
begin
  -- Only callers that may create records of this scope (or trusted server roles).
  if auth.uid() is not null
     and not private.has_permission(p_company_id, case p_scope when 'sample' then 'samples.write' else 'quality.write' end) then
    raise exception 'Numara üretme yetkiniz yok.' using errcode = '42501';
  end if;

  select s.* into v_seq
  from public.number_sequences s
  where s.company_id = p_company_id
    and s.scope = p_scope
    and s.is_active
    and (s.plant_id = p_plant_id or s.plant_id is null)
  order by s.plant_id nulls last
  limit 1
  for update;

  if not found then
    insert into public.number_sequences (company_id, plant_id, scope, prefix)
    values (p_company_id, null, p_scope, case p_scope when 'sample' then 'NMN' else 'DOF' end)
    on conflict on constraint number_sequences_scope_key do nothing;

    select s.* into v_seq
    from public.number_sequences s
    where s.company_id = p_company_id and s.scope = p_scope and s.plant_id is null
    for update;
  end if;

  select cs.timezone into v_tz from public.company_settings cs where cs.company_id = p_company_id;
  v_year := extract(year from (now() at time zone coalesce(v_tz, 'Europe/Istanbul')))::integer;

  if v_seq.reset_policy = 'yearly' and v_seq.current_year is distinct from v_year then
    v_value := 1;
  else
    v_value := v_seq.current_value + 1;
  end if;

  update public.number_sequences
     set current_value = v_value, current_year = v_year
   where id = v_seq.id;

  v_num := v_value::text;
  if char_length(v_num) < v_seq.padding then
    v_num := lpad(v_num, v_seq.padding, '0');
  end if;

  return replace(replace(replace(replace(v_seq.format,
           '{PREFIX}', v_seq.prefix),
           '{YYYY}', v_year::text),
           '{YY}', right(v_year::text, 2)),
           '{SEQ}', v_num);
end;
$$;

-- ---------------------------------------------------------------------
-- Samples (sample sets)
-- ---------------------------------------------------------------------
create table public.samples (
  id                   uuid primary key default gen_random_uuid(),
  company_id           uuid not null references public.companies (id) on delete restrict,
  plant_id             uuid,
  sample_no            text not null check (char_length(btrim(sample_no)) between 1 and 60),
  sample_kind          text not null default 'concrete' check (sample_kind in ('concrete', 'core')),
  -- internal = taken by our own staff / own production; external = brought by / taken for a third party
  source_type          text not null default 'internal' check (source_type in ('internal', 'external')),
  external_source_name text check (external_source_name is null or char_length(external_source_name) <= 300),
  external_reference   text check (external_reference is null or char_length(external_reference) <= 120),
  customer_id          uuid,
  project_id           uuid,
  delivery_id          uuid,
  concrete_class       text check (concrete_class is null or concrete_class ~ '^C[0-9]{1,3}/[0-9]{1,3}$'),
  exposure_class       text check (exposure_class is null or char_length(exposure_class) <= 40),
  structural_element   text check (structural_element is null or char_length(structural_element) <= 200),
  sampled_at           timestamptz not null,
  sampled_by           uuid references public.profiles (id) on delete restrict,
  sampling_location    text check (sampling_location is null or char_length(sampling_location) <= 300),
  -- raw on-site readings at sampling time (slump, temperatures...) - never calculated values
  field_measurements   jsonb not null default '{}'::jsonb check (jsonb_typeof(field_measurements) = 'object'),
  status               text not null default 'registered'
                       check (status in ('registered', 'curing', 'in_testing', 'completed', 'cancelled')),
  notes                text check (notes is null or char_length(notes) <= 2000),
  deleted_at           timestamptz,
  deleted_by           uuid references public.profiles (id) on delete restrict,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references public.profiles (id) on delete restrict,
  updated_by           uuid references public.profiles (id) on delete restrict,
  constraint samples_company_id_id_key unique (company_id, id),
  constraint samples_company_no_key unique (company_id, sample_no),
  constraint samples_external_source_check
    check (source_type = 'internal' or external_source_name is not null),
  constraint samples_project_requires_customer check (project_id is null or customer_id is not null),
  constraint samples_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint samples_customer_fk foreign key (company_id, customer_id)
    references public.customers (company_id, id) on delete restrict,
  constraint samples_project_fk foreign key (company_id, customer_id, project_id)
    references public.projects (company_id, customer_id, id) on delete restrict,
  constraint samples_delivery_fk foreign key (company_id, delivery_id)
    references public.deliveries (company_id, id) on delete restrict
);
comment on table public.samples is 'A sample SET. Individual specimens live in sample_specimens; testing occasions in test_sessions.';
create index samples_company_date_idx on public.samples (company_id, sampled_at desc);
create index samples_plant_idx on public.samples (plant_id);
create index samples_customer_idx on public.samples (customer_id);
create index samples_project_idx on public.samples (project_id);
create index samples_delivery_idx on public.samples (delivery_id);
create index samples_status_idx on public.samples (company_id, status) where deleted_at is null;

create table public.sample_specimens (
  id                    uuid primary key default gen_random_uuid(),
  company_id            uuid not null references public.companies (id) on delete restrict,
  sample_id             uuid not null,
  specimen_no           integer not null check (specimen_no between 1 and 99),
  specimen_type         text not null default 'cube_150'
                        check (specimen_type in ('cube_150', 'cube_100', 'cylinder_150x300', 'cylinder_100x200', 'core', 'prism', 'other')),
  planned_test_age_days integer check (planned_test_age_days is null or planned_test_age_days between 1 and 365),
  curing_method         text check (curing_method is null or curing_method in ('water_tank', 'moist_room', 'field', 'other')),
  status                text not null default 'curing'
                        check (status in ('curing', 'ready', 'tested', 'discarded', 'lost')),
  notes                 text check (notes is null or char_length(notes) <= 1000),
  deleted_at            timestamptz,
  deleted_by            uuid references public.profiles (id) on delete restrict,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            uuid references public.profiles (id) on delete restrict,
  updated_by            uuid references public.profiles (id) on delete restrict,
  constraint sample_specimens_company_id_id_key unique (company_id, id),
  constraint sample_specimens_no_key unique (sample_id, specimen_no),
  constraint sample_specimens_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict
);

create table public.sample_events (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies (id) on delete restrict,
  sample_id   uuid not null,
  event_type  text not null check (event_type in (
                'created', 'status_changed', 'specimen_added', 'specimen_status_changed',
                'test_session_created', 'test_session_status_changed', 'result_revised',
                'ebis_recorded', 'document_attached', 'note')),
  event_at    timestamptz not null default now(),
  actor_id    uuid references public.profiles (id) on delete restrict,
  from_status text,
  to_status   text,
  payload     jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  note        text check (note is null or char_length(note) <= 2000),
  created_at  timestamptz not null default now(),
  constraint sample_events_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict
);
comment on table public.sample_events is 'Append-only sample history. System events are written by triggers; users may only add "note" events.';
create index sample_events_sample_idx on public.sample_events (sample_id, event_at);

-- ---------------------------------------------------------------------
-- Laboratory: devices, test methods, sessions, results, revisions
-- ---------------------------------------------------------------------
create table public.devices (
  id                            uuid primary key default gen_random_uuid(),
  company_id                    uuid not null references public.companies (id) on delete restrict,
  plant_id                      uuid,
  name                          text not null check (char_length(btrim(name)) between 2 and 200),
  device_type                   text not null check (device_type in (
                                  'compression_machine', 'scale', 'thermometer', 'slump_cone', 'air_meter',
                                  'sieve_set', 'oven', 'curing_tank', 'caliper', 'other')),
  manufacturer                  text check (manufacturer is null or char_length(manufacturer) <= 120),
  model                         text check (model is null or char_length(model) <= 120),
  serial_no                     text check (serial_no is null or char_length(serial_no) <= 120),
  asset_tag                     text check (asset_tag is null or char_length(asset_tag) <= 60),
  calibration_interval_months   integer check (calibration_interval_months is null or calibration_interval_months between 1 and 120),
  last_calibrated_on            date,
  calibration_due_on            date,
  calibration_certificate_document_id uuid,  -- FK added with documents
  status                        text not null default 'active' check (status in ('active', 'out_of_service', 'retired')),
  notes                         text check (notes is null or char_length(notes) <= 2000),
  deleted_at                    timestamptz,
  deleted_by                    uuid references public.profiles (id) on delete restrict,
  created_at                    timestamptz not null default now(),
  updated_at                    timestamptz not null default now(),
  created_by                    uuid references public.profiles (id) on delete restrict,
  updated_by                    uuid references public.profiles (id) on delete restrict,
  constraint devices_company_id_id_key unique (company_id, id),
  constraint devices_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint devices_calibration_dates_check
    check (calibration_due_on is null or last_calibrated_on is null or calibration_due_on >= last_calibrated_on)
);
create unique index devices_serial_key on public.devices (company_id, serial_no) where serial_no is not null and deleted_at is null;
create index devices_calibration_due_idx on public.devices (company_id, calibration_due_on) where status = 'active';

-- company_id NULL = global (system) method maintained by BetonIQ.
create table public.test_methods (
  id                  uuid primary key default gen_random_uuid(),
  company_id          uuid references public.companies (id) on delete restrict,
  code                text not null check (code ~ '^[A-Z0-9_.-]{2,40}$'),
  name                text not null check (char_length(btrim(name)) between 2 and 200),
  standard_reference  text check (standard_reference is null or char_length(standard_reference) <= 120),
  category            text not null check (category in ('fresh_concrete', 'hardened_concrete', 'aggregate', 'other')),
  result_unit         text check (result_unit is null or char_length(result_unit) <= 20),
  -- JSON description of the raw fields the method expects (UI/validation driven)
  raw_schema          jsonb not null default '{}'::jsonb check (jsonb_typeof(raw_schema) = 'object'),
  calculation_method  text check (calculation_method is null or calculation_method ~ '^[a-z0-9_]{2,60}$'),
  calculation_version text check (calculation_version is null or calculation_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references public.profiles (id) on delete restrict,
  updated_by          uuid references public.profiles (id) on delete restrict,
  constraint test_methods_code_key unique nulls not distinct (company_id, code)
);
comment on table public.test_methods is 'Test method catalog. company_id NULL rows are global system methods (read-only for tenants).';

insert into public.test_methods (company_id, code, name, standard_reference, category, result_unit, raw_schema, calculation_method, calculation_version) values
  (null, 'CONC_COMPRESSIVE', 'Beton basınç dayanımı', 'TS EN 12390-3', 'hardened_concrete', 'MPa',
   '{"fields":[{"key":"max_load_kn","unit":"kN","required":true},{"key":"length_mm","unit":"mm"},{"key":"width_mm","unit":"mm"},{"key":"height_mm","unit":"mm"},{"key":"diameter_mm","unit":"mm"},{"key":"mass_g","unit":"g"},{"key":"failure_type","type":"text"}]}',
   'compressive_strength', '1.0.0'),
  (null, 'CONC_SLUMP', 'Taze beton çökme (slump) deneyi', 'TS EN 12350-2', 'fresh_concrete', 'mm',
   '{"fields":[{"key":"slump_mm","unit":"mm","required":true}]}', 'direct_reading', '1.0.0'),
  (null, 'CONC_AIR', 'Taze beton hava içeriği', 'TS EN 12350-7', 'fresh_concrete', '%',
   '{"fields":[{"key":"air_content_pct","unit":"%","required":true}]}', 'direct_reading', '1.0.0'),
  (null, 'CONC_FRESH_DENSITY', 'Taze beton birim hacim kütlesi', 'TS EN 12350-6', 'fresh_concrete', 'kg/m³',
   '{"fields":[{"key":"container_mass_kg","unit":"kg","required":true},{"key":"filled_mass_kg","unit":"kg","required":true},{"key":"container_volume_m3","unit":"m³","required":true}]}',
   'fresh_density', '1.0.0'),
  (null, 'CONC_TEMPERATURE', 'Taze beton sıcaklığı', null, 'fresh_concrete', '°C',
   '{"fields":[{"key":"concrete_temp_c","unit":"°C","required":true},{"key":"ambient_temp_c","unit":"°C"}]}', 'direct_reading', '1.0.0'),
  (null, 'AGG_SIEVE', 'Agrega elek analizi', 'TS EN 933-1', 'aggregate', '%',
   '{"fields":[{"key":"sieves","type":"array","required":true},{"key":"dry_mass_g","unit":"g","required":true}]}', 'sieve_passing', '1.0.0'),
  (null, 'AGG_WATER_ABSORPTION', 'Agrega su emme ve tane yoğunluğu', 'TS EN 1097-6', 'aggregate', '%',
   '{"fields":[{"key":"ssd_mass_g","unit":"g","required":true},{"key":"dry_mass_g","unit":"g","required":true}]}', 'water_absorption', '1.0.0'),
  (null, 'AGG_FINES', 'Agrega ince madde içeriği', 'TS EN 933-1', 'aggregate', '%',
   '{"fields":[{"key":"initial_dry_mass_g","unit":"g","required":true},{"key":"washed_dry_mass_g","unit":"g","required":true}]}', 'fines_content', '1.0.0');

create table public.test_sessions (
  id                 uuid primary key default gen_random_uuid(),
  company_id         uuid not null references public.companies (id) on delete restrict,
  plant_id           uuid,
  sample_id          uuid not null,
  test_method_id     uuid not null references public.test_methods (id) on delete restrict,
  device_id          uuid,
  test_age_days      integer check (test_age_days is null or test_age_days between 0 and 365),
  planned_on         date,
  tested_at          timestamptz,
  tested_by          uuid references public.profiles (id) on delete restrict,
  status             text not null default 'planned'
                     check (status in ('planned', 'in_progress', 'completed', 'approved', 'cancelled')),
  approved_by        uuid references public.profiles (id) on delete restrict,
  approved_at        timestamptz,
  ambient_conditions jsonb not null default '{}'::jsonb check (jsonb_typeof(ambient_conditions) = 'object'),
  notes              text check (notes is null or char_length(notes) <= 2000),
  deleted_at         timestamptz,
  deleted_by         uuid references public.profiles (id) on delete restrict,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid references public.profiles (id) on delete restrict,
  updated_by         uuid references public.profiles (id) on delete restrict,
  constraint test_sessions_company_id_id_key unique (company_id, id),
  constraint test_sessions_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict,
  constraint test_sessions_device_fk foreign key (company_id, device_id)
    references public.devices (company_id, id) on delete restrict,
  constraint test_sessions_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint test_sessions_approval_check
    check (status <> 'approved' or (approved_by is not null and approved_at is not null))
);
comment on table public.test_sessions is 'A testing occasion of a sample (e.g. 7-day / 28-day compressive strength). A sample has many sessions.';
create index test_sessions_sample_idx on public.test_sessions (sample_id);
create index test_sessions_planned_idx on public.test_sessions (company_id, planned_on) where status in ('planned', 'in_progress');
create index test_sessions_method_idx on public.test_sessions (test_method_id);
create index test_sessions_device_idx on public.test_sessions (device_id);

create table public.test_results (
  id                  uuid primary key default gen_random_uuid(),
  company_id          uuid not null references public.companies (id) on delete restrict,
  test_session_id     uuid not null,
  sample_specimen_id  uuid,
  sequence_no         integer not null default 1 check (sequence_no between 1 and 999),
  -- RAW measurements exactly as read from the instrument / operator
  raw_measurements    jsonb not null check (jsonb_typeof(raw_measurements) = 'object'),
  measured_at         timestamptz,
  -- CALCULATED values, always reproducible from raw + method/version
  calc_value          numeric,
  calc_unit           text check (calc_unit is null or char_length(calc_unit) <= 20),
  calc_details        jsonb check (calc_details is null or jsonb_typeof(calc_details) = 'object'),
  calculation_method  text check (calculation_method is null or calculation_method ~ '^[a-z0-9_]{2,60}$'),
  calculation_version text check (calculation_version is null or calculation_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  calculated_at       timestamptz,
  status              text not null default 'draft' check (status in ('draft', 'final', 'invalidated')),
  invalidation_reason text check (invalidation_reason is null or char_length(invalidation_reason) <= 1000),
  revision_no         integer not null default 1 check (revision_no >= 1),
  -- Transient: reason for the change being written. Moved into test_result_revisions
  -- by trigger and cleared. Mandatory when changing a non-draft result.
  change_reason       text check (change_reason is null or char_length(change_reason) <= 1000),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references public.profiles (id) on delete restrict,
  updated_by          uuid references public.profiles (id) on delete restrict,
  constraint test_results_company_id_id_key unique (company_id, id),
  constraint test_results_sequence_key unique (test_session_id, sequence_no),
  constraint test_results_session_fk foreign key (company_id, test_session_id)
    references public.test_sessions (company_id, id) on delete restrict,
  constraint test_results_specimen_fk foreign key (company_id, sample_specimen_id)
    references public.sample_specimens (company_id, id) on delete restrict,
  constraint test_results_calc_provenance_check
    check (calc_value is null or (calculation_method is not null and calculation_version is not null and calculated_at is not null)),
  constraint test_results_invalidation_check
    check (status <> 'invalidated' or invalidation_reason is not null)
);
comment on table public.test_results is 'Individual measurement of a test session. raw_measurements are kept separate from calc_* values; results are never hard-deleted (use status=invalidated).';
create index test_results_specimen_idx on public.test_results (sample_specimen_id);

create table public.test_result_revisions (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies (id) on delete restrict,
  test_result_id  uuid not null,
  revision_no     integer not null check (revision_no >= 1),
  previous_values jsonb not null,
  change_reason   text,
  changed_by      uuid references public.profiles (id) on delete restrict,
  changed_at      timestamptz not null default now(),
  constraint test_result_revisions_key unique (test_result_id, revision_no),
  constraint test_result_revisions_result_fk foreign key (company_id, test_result_id)
    references public.test_results (company_id, id) on delete restrict
);
comment on table public.test_result_revisions is 'Immutable history: snapshot of a test result BEFORE each change. Written only by trigger.';

-- ---------------------------------------------------------------------
-- Triggers: numbering, validation, history
-- ---------------------------------------------------------------------
create or replace function private.assign_sample_no()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.sample_no is null or btrim(new.sample_no) = '' then
    new.sample_no := private.next_document_number(new.company_id, new.plant_id, 'sample');
  end if;
  return new;
end;
$$;

create or replace function private.log_sample_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'samples' then
    if tg_op = 'INSERT' then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, to_status, payload)
      values (new.company_id, new.id, 'created', auth.uid(), new.status,
              jsonb_build_object('sample_no', new.sample_no, 'source_type', new.source_type));
    elsif new.status is distinct from old.status then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, from_status, to_status)
      values (new.company_id, new.id, 'status_changed', auth.uid(), old.status, new.status);
    end if;
  elsif tg_table_name = 'sample_specimens' then
    if tg_op = 'INSERT' then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, to_status, payload)
      values (new.company_id, new.sample_id, 'specimen_added', auth.uid(), new.status,
              jsonb_build_object('specimen_id', new.id, 'specimen_no', new.specimen_no, 'specimen_type', new.specimen_type));
    elsif new.status is distinct from old.status then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, from_status, to_status, payload)
      values (new.company_id, new.sample_id, 'specimen_status_changed', auth.uid(), old.status, new.status,
              jsonb_build_object('specimen_id', new.id, 'specimen_no', new.specimen_no));
    end if;
  elsif tg_table_name = 'test_sessions' then
    if tg_op = 'INSERT' then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, to_status, payload)
      values (new.company_id, new.sample_id, 'test_session_created', auth.uid(), new.status,
              jsonb_build_object('test_session_id', new.id, 'test_method_id', new.test_method_id, 'test_age_days', new.test_age_days));
    elsif new.status is distinct from old.status then
      insert into public.sample_events (company_id, sample_id, event_type, actor_id, from_status, to_status, payload)
      values (new.company_id, new.sample_id, 'test_session_status_changed', auth.uid(), old.status, new.status,
              jsonb_build_object('test_session_id', new.id));
    end if;
  end if;
  return null;
end;
$$;

-- test_sessions.test_method_id must be global or belong to the same company.
create or replace function private.validate_test_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_method_company uuid;
begin
  select tm.company_id into v_method_company from public.test_methods tm where tm.id = new.test_method_id;
  if v_method_company is not null and v_method_company <> new.company_id then
    raise exception 'Deney metodu başka bir şirkete ait.' using errcode = '23503';
  end if;
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status <> 'approved')
     and auth.uid() is not null and not private.has_permission(new.company_id, 'lab.approve') then
    raise exception 'Deney onaylama yetkiniz yok.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- A result's specimen must belong to the session's sample.
create or replace function private.validate_test_result()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sample_specimen_id is not null and not exists (
       select 1
       from public.test_sessions ts
       join public.sample_specimens sp on sp.sample_id = ts.sample_id
       where ts.id = new.test_session_id and sp.id = new.sample_specimen_id
     ) then
    raise exception 'Numune örneği, deney oturumunun numunesine ait değil.' using errcode = '23503';
  end if;
  return new;
end;
$$;

-- Every change to measured/calculated data of a result is preserved.
create or replace function private.record_test_result_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (old.raw_measurements, old.measured_at, old.calc_value, old.calc_unit, old.calc_details,
      old.calculation_method, old.calculation_version, old.status, old.sample_specimen_id,
      old.sequence_no, old.invalidation_reason)
     is distinct from
     (new.raw_measurements, new.measured_at, new.calc_value, new.calc_unit, new.calc_details,
      new.calculation_method, new.calculation_version, new.status, new.sample_specimen_id,
      new.sequence_no, new.invalidation_reason) then

    if old.status <> 'draft' and coalesce(btrim(new.change_reason), '') = '' then
      raise exception 'Kesinleşmiş bir deney sonucu değiştirilirken değişiklik gerekçesi (change_reason) zorunludur.'
        using errcode = '23514';
    end if;

    insert into public.test_result_revisions (company_id, test_result_id, revision_no, previous_values, change_reason, changed_by)
    values (old.company_id, old.id, old.revision_no, to_jsonb(old) - 'change_reason', nullif(btrim(new.change_reason), ''), auth.uid());

    new.revision_no := old.revision_no + 1;
  end if;
  new.change_reason := null;
  return new;
end;
$$;

create trigger tg_10_stamp before insert or update on public.customers
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.projects
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.deliveries
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.number_sequences
  for each row execute function private.stamp_row();

create trigger tg_10_stamp before insert or update on public.samples
  for each row execute function private.stamp_row();
create trigger tg_20_sample_no before insert on public.samples
  for each row execute function private.assign_sample_no();
create trigger tg_70_event after insert or update of status on public.samples
  for each row execute function private.log_sample_event();

create trigger tg_10_stamp before insert or update on public.sample_specimens
  for each row execute function private.stamp_row();
create trigger tg_70_event after insert or update of status on public.sample_specimens
  for each row execute function private.log_sample_event();

create trigger tg_10_stamp before insert or update on public.sample_events
  for each row execute function private.stamp_row();

create trigger tg_10_stamp before insert or update on public.devices
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.test_methods
  for each row execute function private.stamp_row();

create trigger tg_10_stamp before insert or update on public.test_sessions
  for each row execute function private.stamp_row();
create trigger tg_20_validate before insert or update on public.test_sessions
  for each row execute function private.validate_test_session();
create trigger tg_70_event after insert or update of status on public.test_sessions
  for each row execute function private.log_sample_event();

create trigger tg_10_stamp before insert or update on public.test_results
  for each row execute function private.stamp_row();
create trigger tg_20_validate before insert or update on public.test_results
  for each row execute function private.validate_test_result();
create trigger tg_30_revision before update on public.test_results
  for each row execute function private.record_test_result_revision();
