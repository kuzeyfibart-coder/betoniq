-- =====================================================================
-- BetonIQ - Migration 0300: aggregate, field control, quality (DÖF),
-- documents, report branding, manual EBİS tracking, notifications, audit
-- =====================================================================

-- ---------------------------------------------------------------------
-- Aggregate
-- ---------------------------------------------------------------------
create table public.aggregate_sources (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies (id) on delete restrict,
  plant_id        uuid,
  name            text not null check (char_length(btrim(name)) between 2 and 200),
  supplier_name   text check (supplier_name is null or char_length(supplier_name) <= 200),
  quarry_location text check (quarry_location is null or char_length(quarry_location) <= 300),
  material_type   text not null check (material_type in ('natural_sand', 'crushed_sand', 'crushed_stone', 'gravel', 'filler', 'other')),
  size_fraction   text check (size_fraction is null or size_fraction ~ '^[0-9]{1,3}(\.[0-9])?-[0-9]{1,3}(\.[0-9])?$'),
  is_active       boolean not null default true,
  notes           text check (notes is null or char_length(notes) <= 2000),
  deleted_at      timestamptz,
  deleted_by      uuid references public.profiles (id) on delete restrict,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references public.profiles (id) on delete restrict,
  updated_by      uuid references public.profiles (id) on delete restrict,
  constraint aggregate_sources_company_id_id_key unique (company_id, id),
  constraint aggregate_sources_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict
);

create table public.aggregate_tests (
  id                  uuid primary key default gen_random_uuid(),
  company_id          uuid not null references public.companies (id) on delete restrict,
  plant_id            uuid,
  aggregate_source_id uuid not null,
  test_method_id      uuid not null references public.test_methods (id) on delete restrict,
  device_id           uuid,
  sample_ref          text check (sample_ref is null or char_length(sample_ref) <= 60),
  sampled_at          timestamptz,
  tested_at           timestamptz,
  tested_by           uuid references public.profiles (id) on delete restrict,
  raw_measurements    jsonb not null default '{}'::jsonb check (jsonb_typeof(raw_measurements) = 'object'),
  calc_results        jsonb check (calc_results is null or jsonb_typeof(calc_results) = 'object'),
  calculation_method  text check (calculation_method is null or calculation_method ~ '^[a-z0-9_]{2,60}$'),
  calculation_version text check (calculation_version is null or calculation_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  calculated_at       timestamptz,
  conformity          text not null default 'pending' check (conformity in ('pending', 'conforming', 'nonconforming')),
  status              text not null default 'draft' check (status in ('draft', 'final', 'invalidated')),
  notes               text check (notes is null or char_length(notes) <= 2000),
  deleted_at          timestamptz,
  deleted_by          uuid references public.profiles (id) on delete restrict,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references public.profiles (id) on delete restrict,
  updated_by          uuid references public.profiles (id) on delete restrict,
  constraint aggregate_tests_company_id_id_key unique (company_id, id),
  constraint aggregate_tests_source_fk foreign key (company_id, aggregate_source_id)
    references public.aggregate_sources (company_id, id) on delete restrict,
  constraint aggregate_tests_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint aggregate_tests_device_fk foreign key (company_id, device_id)
    references public.devices (company_id, id) on delete restrict,
  constraint aggregate_tests_calc_provenance_check
    check (calc_results is null or (calculation_method is not null and calculation_version is not null))
);
create index aggregate_tests_source_idx on public.aggregate_tests (aggregate_source_id, tested_at desc);

-- ---------------------------------------------------------------------
-- Field control
-- ---------------------------------------------------------------------
create table public.field_inspections (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies (id) on delete restrict,
  plant_id        uuid,
  project_id      uuid,
  delivery_id     uuid,
  sample_id       uuid,
  inspection_type text not null check (inspection_type in ('fresh_concrete', 'pour_supervision', 'curing', 'visual', 'other')),
  inspected_at    timestamptz not null,
  inspector_id    uuid references public.profiles (id) on delete restrict,
  -- raw readings taken on site (slump, temperature, ...)
  measurements    jsonb not null default '{}'::jsonb check (jsonb_typeof(measurements) = 'object'),
  result          text not null default 'observation' check (result in ('pass', 'fail', 'observation')),
  latitude        numeric(9, 6) check (latitude is null or latitude between -90 and 90),
  longitude       numeric(9, 6) check (longitude is null or longitude between -180 and 180),
  notes           text check (notes is null or char_length(notes) <= 2000),
  deleted_at      timestamptz,
  deleted_by      uuid references public.profiles (id) on delete restrict,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references public.profiles (id) on delete restrict,
  updated_by      uuid references public.profiles (id) on delete restrict,
  constraint field_inspections_company_id_id_key unique (company_id, id),
  constraint field_inspections_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint field_inspections_project_fk foreign key (company_id, project_id)
    references public.projects (company_id, id) on delete restrict,
  constraint field_inspections_delivery_fk foreign key (company_id, delivery_id)
    references public.deliveries (company_id, id) on delete restrict,
  constraint field_inspections_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict
);
create index field_inspections_company_date_idx on public.field_inspections (company_id, inspected_at desc);
create index field_inspections_project_idx on public.field_inspections (project_id);

-- ---------------------------------------------------------------------
-- Quality management: nonconformities (DÖF) & corrective actions
-- ---------------------------------------------------------------------
create table public.nonconformities (
  id                  uuid primary key default gen_random_uuid(),
  company_id          uuid not null references public.companies (id) on delete restrict,
  plant_id            uuid,
  nc_no               text not null check (char_length(btrim(nc_no)) between 1 and 60),
  title               text not null check (char_length(btrim(title)) between 3 and 300),
  description         text check (description is null or char_length(description) <= 5000),
  source_type         text not null check (source_type in (
                        'test_result', 'field_inspection', 'aggregate_test', 'customer_complaint', 'internal_audit', 'supplier', 'other')),
  sample_id           uuid,
  test_result_id      uuid,
  field_inspection_id uuid,
  aggregate_test_id   uuid,
  customer_id         uuid,
  severity            text not null default 'minor' check (severity in ('minor', 'major', 'critical')),
  status              text not null default 'open'
                      check (status in ('open', 'investigating', 'action_required', 'closed', 'cancelled')),
  root_cause          text check (root_cause is null or char_length(root_cause) <= 5000),
  detected_at         timestamptz not null default now(),
  detected_by         uuid references public.profiles (id) on delete restrict,
  closed_at           timestamptz,
  closed_by           uuid references public.profiles (id) on delete restrict,
  deleted_at          timestamptz,
  deleted_by          uuid references public.profiles (id) on delete restrict,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references public.profiles (id) on delete restrict,
  updated_by          uuid references public.profiles (id) on delete restrict,
  constraint nonconformities_company_id_id_key unique (company_id, id),
  constraint nonconformities_company_no_key unique (company_id, nc_no),
  constraint nonconformities_closed_check check (status <> 'closed' or closed_at is not null),
  constraint nonconformities_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict,
  constraint nonconformities_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict,
  constraint nonconformities_result_fk foreign key (company_id, test_result_id)
    references public.test_results (company_id, id) on delete restrict,
  constraint nonconformities_inspection_fk foreign key (company_id, field_inspection_id)
    references public.field_inspections (company_id, id) on delete restrict,
  constraint nonconformities_aggregate_test_fk foreign key (company_id, aggregate_test_id)
    references public.aggregate_tests (company_id, id) on delete restrict,
  constraint nonconformities_customer_fk foreign key (company_id, customer_id)
    references public.customers (company_id, id) on delete restrict
);
create index nonconformities_status_idx on public.nonconformities (company_id, status) where deleted_at is null;

create table public.corrective_actions (
  id                   uuid primary key default gen_random_uuid(),
  company_id           uuid not null references public.companies (id) on delete restrict,
  nonconformity_id     uuid not null,
  action_type          text not null default 'corrective' check (action_type in ('containment', 'corrective', 'preventive')),
  description          text not null check (char_length(btrim(description)) between 3 and 5000),
  responsible_user_id  uuid references public.profiles (id) on delete restrict,
  due_on               date,
  status               text not null default 'planned'
                       check (status in ('planned', 'in_progress', 'completed', 'verified', 'cancelled')),
  completed_at         timestamptz,
  effectiveness_notes  text check (effectiveness_notes is null or char_length(effectiveness_notes) <= 5000),
  verified_by          uuid references public.profiles (id) on delete restrict,
  verified_at          timestamptz,
  deleted_at           timestamptz,
  deleted_by           uuid references public.profiles (id) on delete restrict,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references public.profiles (id) on delete restrict,
  updated_by           uuid references public.profiles (id) on delete restrict,
  constraint corrective_actions_company_id_id_key unique (company_id, id),
  constraint corrective_actions_nc_fk foreign key (company_id, nonconformity_id)
    references public.nonconformities (company_id, id) on delete restrict,
  constraint corrective_actions_verified_check
    check (status <> 'verified' or (verified_by is not null and verified_at is not null))
);
create index corrective_actions_nc_idx on public.corrective_actions (nonconformity_id);
create index corrective_actions_responsible_idx on public.corrective_actions (responsible_user_id) where status in ('planned', 'in_progress');

create or replace function private.assign_nc_no()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.nc_no is null or btrim(new.nc_no) = '' then
    new.nc_no := private.next_document_number(new.company_id, new.plant_id, 'nonconformity');
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Documents (metadata for objects in private storage buckets)
-- ---------------------------------------------------------------------
create table public.documents (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies (id) on delete restrict,
  plant_id      uuid,
  bucket        text not null check (bucket in ('company-assets', 'documents')),
  storage_path  text not null check (char_length(storage_path) <= 1000),
  file_name     text not null check (char_length(btrim(file_name)) between 1 and 255),
  mime_type     text check (mime_type is null or char_length(mime_type) <= 120),
  size_bytes    bigint check (size_bytes is null or (size_bytes >= 0 and size_bytes <= 52428800)),
  checksum_sha256 text check (checksum_sha256 is null or checksum_sha256 ~ '^[0-9a-f]{64}$'),
  category      text not null default 'other' check (category in (
                  'logo', 'calibration_certificate', 'test_report', 'delivery_note', 'photo', 'nonconformity_evidence', 'other')),
  related_table text check (related_table is null or related_table in (
                  'samples', 'test_sessions', 'test_results', 'devices', 'deliveries', 'aggregate_tests',
                  'field_inspections', 'nonconformities', 'corrective_actions', 'report_runs', 'company_settings')),
  related_id    uuid,
  deleted_at    timestamptz,
  deleted_by    uuid references public.profiles (id) on delete restrict,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references public.profiles (id) on delete restrict,
  updated_by    uuid references public.profiles (id) on delete restrict,
  constraint documents_company_id_id_key unique (company_id, id),
  constraint documents_object_key unique (bucket, storage_path),
  -- objects must live inside the company's own folder: <company_id>/...
  constraint documents_path_scope check (starts_with(storage_path, company_id::text || '/')),
  constraint documents_related_pair check ((related_table is null) = (related_id is null)),
  constraint documents_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete restrict
);
create index documents_related_idx on public.documents (related_table, related_id);

alter table public.devices
  add constraint devices_certificate_fk foreign key (company_id, calibration_certificate_document_id)
  references public.documents (company_id, id) on delete restrict;

-- ---------------------------------------------------------------------
-- Report branding foundation (PDF generation comes in a later milestone)
-- ---------------------------------------------------------------------
create table public.report_templates (
  id               uuid primary key default gen_random_uuid(),
  company_id       uuid not null references public.companies (id) on delete restrict,
  code             text not null check (code ~ '^[A-Z0-9_-]{2,40}$'),
  name             text not null check (char_length(btrim(name)) between 2 and 200),
  report_type      text not null check (report_type in (
                     'concrete_test_report', 'sample_receipt', 'delivery_report', 'aggregate_test_report',
                     'field_inspection_report', 'nonconformity_report', 'general')),
  title            text check (title is null or char_length(title) <= 200),
  subtitle         text check (subtitle is null or char_length(subtitle) <= 300),
  header_text      text check (header_text is null or char_length(header_text) <= 2000),
  footer_text      text check (footer_text is null or char_length(footer_text) <= 2000),
  -- NULL = inherit company_settings.signatory_labels
  signatory_labels jsonb check (signatory_labels is null or (jsonb_typeof(signatory_labels) = 'array' and jsonb_array_length(signatory_labels) <= 6)),
  -- colors, logo position, fonts ...; NULL keys inherit company_settings
  branding         jsonb not null default '{}'::jsonb check (jsonb_typeof(branding) = 'object'),
  layout           jsonb not null default '{}'::jsonb check (jsonb_typeof(layout) = 'object'),
  version          integer not null default 1 check (version >= 1),
  is_default       boolean not null default false,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid references public.profiles (id) on delete restrict,
  updated_by       uuid references public.profiles (id) on delete restrict,
  constraint report_templates_company_id_id_key unique (company_id, id),
  constraint report_templates_code_key unique (company_id, code)
);
create unique index report_templates_one_default
  on public.report_templates (company_id, report_type) where is_default and is_active;

create table public.report_runs (
  id                 uuid primary key default gen_random_uuid(),
  company_id         uuid not null references public.companies (id) on delete restrict,
  report_template_id uuid not null,
  template_version   integer not null,
  -- frozen copy of template + branding used, so the output can be reproduced/audited
  template_snapshot  jsonb not null default '{}'::jsonb check (jsonb_typeof(template_snapshot) = 'object'),
  subject_table      text check (subject_table is null or subject_table in (
                       'samples', 'test_sessions', 'deliveries', 'aggregate_tests', 'field_inspections', 'nonconformities')),
  subject_id         uuid,
  parameters         jsonb not null default '{}'::jsonb check (jsonb_typeof(parameters) = 'object'),
  status             text not null default 'queued' check (status in ('queued', 'rendering', 'succeeded', 'failed', 'cancelled')),
  output_document_id uuid,
  error_message      text check (error_message is null or char_length(error_message) <= 2000),
  started_at         timestamptz,
  completed_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid references public.profiles (id) on delete restrict,
  updated_by         uuid references public.profiles (id) on delete restrict,
  constraint report_runs_company_id_id_key unique (company_id, id),
  constraint report_runs_template_fk foreign key (company_id, report_template_id)
    references public.report_templates (company_id, id) on delete restrict,
  constraint report_runs_output_fk foreign key (company_id, output_document_id)
    references public.documents (company_id, id) on delete restrict,
  constraint report_runs_subject_pair check ((subject_table is null) = (subject_id is null))
);
create index report_runs_company_date_idx on public.report_runs (company_id, created_at desc);

-- ---------------------------------------------------------------------
-- EBİS - MANUAL tracking only. There is NO integration with the official
-- EBİS system; these rows only record what staff entered there by hand.
-- ---------------------------------------------------------------------
create table public.ebis_records (
  id               uuid primary key default gen_random_uuid(),
  company_id       uuid not null references public.companies (id) on delete restrict,
  sample_id        uuid not null,
  ebis_reference   text not null check (char_length(btrim(ebis_reference)) between 1 and 100),
  transaction_type text not null check (transaction_type in (
                     'sample_registration', 'test_result_entry', 'result_correction', 'cancellation', 'other')),
  transaction_date date not null,
  status           text not null default 'recorded' check (status in ('pending', 'recorded', 'rejected', 'cancelled')),
  notes            text check (notes is null or char_length(notes) <= 2000),
  created_by       uuid not null references public.profiles (id) on delete restrict,
  updated_by       uuid references public.profiles (id) on delete restrict,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint ebis_records_company_id_id_key unique (company_id, id),
  constraint ebis_records_sample_fk foreign key (company_id, sample_id)
    references public.samples (company_id, id) on delete restrict
);
comment on table public.ebis_records is
  'Manuel EBİS takip kaydı. Resmi EBİS sistemi ile otomatik entegrasyon veya bağlantı YOKTUR; kullanıcı EBİS üzerinde yaptığı işlemi elle kaydeder.';
create index ebis_records_sample_idx on public.ebis_records (sample_id);
create index ebis_records_company_date_idx on public.ebis_records (company_id, transaction_date desc);

create or replace function private.log_ebis_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.sample_events (company_id, sample_id, event_type, actor_id, payload)
  values (new.company_id, new.sample_id, 'ebis_recorded', auth.uid(),
          jsonb_build_object('ebis_record_id', new.id, 'ebis_reference', new.ebis_reference,
                             'transaction_type', new.transaction_type, 'status', new.status));
  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- Notifications (written by server-side processes)
-- ---------------------------------------------------------------------
create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references public.companies (id) on delete restrict,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  category     text not null default 'system' check (category in (
                 'calibration_due', 'test_due', 'nonconformity', 'report_ready', 'system', 'other')),
  title        text not null check (char_length(btrim(title)) between 1 and 200),
  body         text check (body is null or char_length(body) <= 2000),
  link_path    text check (link_path is null or (char_length(link_path) <= 500 and link_path like '/%')),
  data         jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id) where read_at is null;

-- ---------------------------------------------------------------------
-- Audit log (append-only, written by trigger only)
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id             uuid primary key default gen_random_uuid(),
  company_id     uuid,          -- intentionally no FK: history must outlive any record
  user_id        uuid,
  actor_role     text,
  table_name     text not null,
  record_id      uuid,
  action         text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_values     jsonb,
  new_values     jsonb,
  changed_fields text[],
  occurred_at    timestamptz not null default now()
);
comment on table public.audit_logs is 'Append-only audit trail of critical tables. For UPDATE only changed columns are stored in old_values/new_values.';
create index audit_logs_company_time_idx on public.audit_logs (company_id, occurred_at desc);
create index audit_logs_record_idx on public.audit_logs (table_name, record_id);
create index audit_logs_user_idx on public.audit_logs (user_id, occurred_at desc);

create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old     jsonb;
  v_new     jsonb;
  v_row     jsonb;
  v_changed text[];
  v_role    text;
begin
  if tg_op in ('UPDATE', 'DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT', 'UPDATE') then v_new := to_jsonb(new); end if;
  v_row := coalesce(v_new, v_old);

  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key)
      into v_changed
      from jsonb_each(v_new) n
     where n.value is distinct from (v_old -> n.key)
       and n.key not in ('updated_at', 'updated_by')
       -- counter increments of numbering sequences are not audit-worthy
       and not (tg_table_name = 'number_sequences' and n.key in ('current_value', 'current_year'));
    if v_changed is null then
      return null;  -- nothing meaningful changed
    end if;
    select jsonb_object_agg(k, v_old -> k), jsonb_object_agg(k, v_new -> k)
      into v_old, v_new
      from unnest(v_changed) as k;
  end if;

  v_role := nullif(current_setting('role', true), 'none');

  insert into public.audit_logs (company_id, user_id, actor_role, table_name, record_id, action, old_values, new_values, changed_fields)
  values (
    case when tg_table_name = 'companies' then (v_row ->> 'id')::uuid else (v_row ->> 'company_id')::uuid end,
    auth.uid(),
    coalesce(v_role, session_user::text),
    tg_table_name,
    (v_row ->> 'id')::uuid,
    tg_op,
    v_old,
    v_new,
    v_changed
  );
  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------
create trigger tg_10_stamp before insert or update on public.aggregate_sources
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.aggregate_tests
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.field_inspections
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.nonconformities
  for each row execute function private.stamp_row();
create trigger tg_20_nc_no before insert on public.nonconformities
  for each row execute function private.assign_nc_no();
create trigger tg_10_stamp before insert or update on public.corrective_actions
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.documents
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.report_templates
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.report_runs
  for each row execute function private.stamp_row();
create trigger tg_10_stamp before insert or update on public.ebis_records
  for each row execute function private.stamp_row();
create trigger tg_70_event after insert on public.ebis_records
  for each row execute function private.log_ebis_event();

-- Append-only history tables
create trigger tg_00_append_only before update or delete on public.audit_logs
  for each row execute function private.prevent_mutation();
create trigger tg_00_append_only before update or delete on public.test_result_revisions
  for each row execute function private.prevent_mutation();
create trigger tg_00_append_only before update or delete on public.sample_events
  for each row execute function private.prevent_mutation();
-- TRUNCATE bypasses row triggers; block it at statement level too.
create trigger tg_00_no_truncate before truncate on public.audit_logs
  for each statement execute function private.prevent_mutation();
create trigger tg_00_no_truncate before truncate on public.test_result_revisions
  for each statement execute function private.prevent_mutation();
create trigger tg_00_no_truncate before truncate on public.sample_events
  for each statement execute function private.prevent_mutation();

-- Critical records: never hard-deleted (soft delete / invalidate / cancel instead)
do $$
declare
  t text;
begin
  foreach t in array array[
    'customers', 'projects', 'deliveries', 'samples', 'sample_specimens', 'test_sessions', 'test_results',
    'devices', 'aggregate_sources', 'aggregate_tests', 'field_inspections', 'nonconformities',
    'corrective_actions', 'documents', 'report_runs', 'ebis_records'
  ] loop
    execute format(
      'create trigger tg_00_no_hard_delete before delete on public.%I for each row execute function private.prevent_hard_delete()', t);
  end loop;
end;
$$;

-- Audit trail on critical tables
do $$
declare
  t text;
begin
  foreach t in array array[
    'companies', 'plants', 'memberships', 'membership_plants', 'company_settings',
    'customers', 'projects', 'deliveries', 'number_sequences',
    'samples', 'sample_specimens', 'devices', 'test_methods', 'test_sessions', 'test_results',
    'aggregate_sources', 'aggregate_tests', 'field_inspections', 'nonconformities', 'corrective_actions',
    'documents', 'report_templates', 'report_runs', 'ebis_records'
  ] loop
    execute format(
      'create trigger tg_90_audit after insert or update or delete on public.%I for each row execute function private.audit_row_change()', t);
  end loop;
end;
$$;
