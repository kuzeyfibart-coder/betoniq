-- =====================================================================
-- BetonIQ - Migration 0400: Row Level Security & privileges
-- ---------------------------------------------------------------------
-- Principles
-- * RLS is enabled on EVERY table in public. No policy = no access.
-- * Tenant checks use the pattern  company_id IN (SELECT private.fn())
--   - helpers are SECURITY DEFINER with search_path='' (no recursion,
--     evaluated once per statement instead of once per row).
-- * Permissions come from public.role_permissions (database, not UI).
-- * anon has no table access at all. service_role bypasses RLS and must
--   never be shipped to clients.
-- * DELETE is not granted on critical tables; history tables are
--   append-only (also enforced by triggers, see 0300).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helper to apply the standard tenant policy set to a table
-- ---------------------------------------------------------------------
create or replace function private.apply_tenant_policies(
  p_table            text,
  p_write_permission text,
  p_plant_scoped     boolean default false,
  p_parent_check     text default null
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_plant text := '(plant_id is null or plant_id in (select private.accessible_plant_ids()))';
  v_read  text := 'company_id in (select private.staff_company_ids())';
  v_write text := format('company_id in (select private.company_ids_with_permission(%L))', p_write_permission);
begin
  if p_plant_scoped then
    v_read  := v_read  || ' and ' || v_plant;
    v_write := v_write || ' and ' || v_plant;
  end if;
  if p_parent_check is not null then
    v_read  := v_read  || ' and ' || p_parent_check;
    v_write := v_write || ' and ' || p_parent_check;
  end if;

  execute format('alter table public.%I enable row level security', p_table);
  execute format('drop policy if exists staff_select on public.%I', p_table);
  execute format('drop policy if exists staff_insert on public.%I', p_table);
  execute format('drop policy if exists staff_update on public.%I', p_table);
  execute format('create policy staff_select on public.%I for select to authenticated using (%s)', p_table, v_read);
  execute format('create policy staff_insert on public.%I for insert to authenticated with check (%s)', p_table, v_write);
  execute format('create policy staff_update on public.%I for update to authenticated using (%s) with check (%s)', p_table, v_write, v_write);
end;
$$;
revoke execute on function private.apply_tenant_policies(text, text, boolean, text) from public;

-- ---------------------------------------------------------------------
-- Enable RLS everywhere (defensive: also done by the helper)
-- ---------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------
create policy permissions_read on public.permissions
  for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions
  for select to authenticated using (true);

-- ---------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------
create policy profiles_select on public.profiles
  for select to authenticated
  using (id in (select private.visible_profile_ids()));
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Companies (creation goes through public.create_company RPC)
-- ---------------------------------------------------------------------
create policy companies_select on public.companies
  for select to authenticated
  using (id in (select private.active_company_ids()));
create policy companies_update on public.companies
  for update to authenticated
  using (id in (select private.company_ids_with_permission('company.manage')))
  with check (id in (select private.company_ids_with_permission('company.manage')));

-- ---------------------------------------------------------------------
-- Plants: staff see the plants they may access
-- ---------------------------------------------------------------------
create policy plants_select on public.plants
  for select to authenticated
  using (company_id in (select private.staff_company_ids())
         and id in (select private.accessible_plant_ids()));
create policy plants_insert on public.plants
  for insert to authenticated
  with check (company_id in (select private.company_ids_with_permission('plants.manage')));
create policy plants_update on public.plants
  for update to authenticated
  using (company_id in (select private.company_ids_with_permission('plants.manage')))
  with check (company_id in (select private.company_ids_with_permission('plants.manage')));

-- ---------------------------------------------------------------------
-- Memberships
-- ---------------------------------------------------------------------
create policy memberships_select on public.memberships
  for select to authenticated
  using (user_id = (select auth.uid())
         or company_id in (select private.staff_company_ids()));
create policy memberships_insert on public.memberships
  for insert to authenticated
  with check (company_id in (select private.company_ids_with_permission('members.manage')));
create policy memberships_update on public.memberships
  for update to authenticated
  using (company_id in (select private.company_ids_with_permission('members.manage')))
  with check (company_id in (select private.company_ids_with_permission('members.manage')));
create policy memberships_delete on public.memberships
  for delete to authenticated
  using (company_id in (select private.company_ids_with_permission('members.manage')));

create policy membership_plants_select on public.membership_plants
  for select to authenticated
  using (company_id in (select private.staff_company_ids()));
create policy membership_plants_insert on public.membership_plants
  for insert to authenticated
  with check (company_id in (select private.company_ids_with_permission('members.manage')));
create policy membership_plants_delete on public.membership_plants
  for delete to authenticated
  using (company_id in (select private.company_ids_with_permission('members.manage')));

-- ---------------------------------------------------------------------
-- Company settings (row is created by trigger; every active member,
-- including customer viewers, may read branding)
-- ---------------------------------------------------------------------
create policy company_settings_select on public.company_settings
  for select to authenticated
  using (company_id in (select private.active_company_ids()));
create policy company_settings_update on public.company_settings
  for update to authenticated
  using (company_id in (select private.company_ids_with_permission('settings.manage')))
  with check (company_id in (select private.company_ids_with_permission('settings.manage')));

-- ---------------------------------------------------------------------
-- Standard tenant tables
-- ---------------------------------------------------------------------
select private.apply_tenant_policies('customers',         'customers.write');
select private.apply_tenant_policies('projects',          'projects.write');
select private.apply_tenant_policies('deliveries',        'deliveries.write', true);
select private.apply_tenant_policies('number_sequences',  'settings.manage',  true);
select private.apply_tenant_policies('samples',           'samples.write',    true);
select private.apply_tenant_policies('sample_specimens',  'samples.write',    false,
  'exists (select 1 from public.samples s where s.id = sample_specimens.sample_id)');
select private.apply_tenant_policies('devices',           'devices.manage',   true);
select private.apply_tenant_policies('test_sessions',     'lab.write',        true);
select private.apply_tenant_policies('test_results',      'lab.write',        false,
  'exists (select 1 from public.test_sessions ts where ts.id = test_results.test_session_id)');
select private.apply_tenant_policies('aggregate_sources', 'aggregate.write',  true);
select private.apply_tenant_policies('aggregate_tests',   'aggregate.write',  true);
select private.apply_tenant_policies('field_inspections', 'field.write',      true);
select private.apply_tenant_policies('nonconformities',   'quality.write',    true);
select private.apply_tenant_policies('corrective_actions','quality.write',    false,
  'exists (select 1 from public.nonconformities n where n.id = corrective_actions.nonconformity_id)');
select private.apply_tenant_policies('documents',         'documents.write',  true);
select private.apply_tenant_policies('report_templates',  'reports.manage');
select private.apply_tenant_policies('report_runs',       'reports.run');
select private.apply_tenant_policies('ebis_records',      'ebis.write',       false,
  'exists (select 1 from public.samples s where s.id = ebis_records.sample_id)');

-- ---------------------------------------------------------------------
-- Customer viewer: read-only access limited to its own customer.
-- (No laboratory data yet - customer portal rules come in a later milestone.)
-- ---------------------------------------------------------------------
create policy customer_viewer_select on public.customers
  for select to authenticated
  using ((company_id, id) in (select cs.company_id, cs.customer_id from private.customer_scope() cs)
         and deleted_at is null);
create policy customer_viewer_select on public.projects
  for select to authenticated
  using ((company_id, customer_id) in (select cs.company_id, cs.customer_id from private.customer_scope() cs)
         and deleted_at is null);
create policy customer_viewer_select on public.deliveries
  for select to authenticated
  using ((company_id, customer_id) in (select cs.company_id, cs.customer_id from private.customer_scope() cs)
         and deleted_at is null);
create policy customer_viewer_select on public.samples
  for select to authenticated
  using ((company_id, customer_id) in (select cs.company_id, cs.customer_id from private.customer_scope() cs)
         and deleted_at is null);

-- ---------------------------------------------------------------------
-- Test methods: global rows readable by every staff member,
-- company rows managed with settings.manage
-- ---------------------------------------------------------------------
create policy test_methods_select on public.test_methods
  for select to authenticated
  using (company_id is null or company_id in (select private.staff_company_ids()));
create policy test_methods_insert on public.test_methods
  for insert to authenticated
  with check (company_id in (select private.company_ids_with_permission('settings.manage')));
create policy test_methods_update on public.test_methods
  for update to authenticated
  using (company_id in (select private.company_ids_with_permission('settings.manage')))
  with check (company_id in (select private.company_ids_with_permission('settings.manage')));

-- ---------------------------------------------------------------------
-- Sample events: readable with the sample; users may only add notes
-- ---------------------------------------------------------------------
create policy sample_events_select on public.sample_events
  for select to authenticated
  using (company_id in (select private.staff_company_ids())
         and exists (select 1 from public.samples s where s.id = sample_events.sample_id));
create policy sample_events_insert_note on public.sample_events
  for insert to authenticated
  with check (company_id in (select private.company_ids_with_permission('samples.write'))
              and event_type = 'note'
              and actor_id = (select auth.uid())
              and exists (select 1 from public.samples s where s.id = sample_events.sample_id));

-- ---------------------------------------------------------------------
-- Test result revisions: read-only (rows are written by trigger)
-- ---------------------------------------------------------------------
create policy test_result_revisions_select on public.test_result_revisions
  for select to authenticated
  using (company_id in (select private.staff_company_ids())
         and exists (select 1 from public.test_results r where r.id = test_result_revisions.test_result_id));

-- ---------------------------------------------------------------------
-- Notifications: own notifications in accessible companies
-- ---------------------------------------------------------------------
create policy notifications_select_own on public.notifications
  for select to authenticated
  using (recipient_id = (select auth.uid())
         and company_id in (select private.active_company_ids()));
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (recipient_id = (select auth.uid())
         and company_id in (select private.active_company_ids()))
  with check (recipient_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Audit logs: read with audit.read; nobody can write directly
-- ---------------------------------------------------------------------
create policy audit_logs_select on public.audit_logs
  for select to authenticated
  using (company_id in (select private.company_ids_with_permission('audit.read')));

-- =====================================================================
-- Privileges (defence in depth on top of RLS)
-- =====================================================================

-- anon: nothing in public.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;

-- authenticated: no TRUNCATE / REFERENCES / TRIGGER anywhere.
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- No DELETE on critical / history tables.
revoke delete on
  public.companies, public.company_settings, public.plants, public.profiles,
  public.permissions, public.role_permissions, public.number_sequences,
  public.customers, public.projects, public.deliveries,
  public.samples, public.sample_specimens, public.sample_events,
  public.devices, public.test_methods, public.test_sessions, public.test_results, public.test_result_revisions,
  public.aggregate_sources, public.aggregate_tests, public.field_inspections,
  public.nonconformities, public.corrective_actions,
  public.documents, public.report_templates, public.report_runs,
  public.ebis_records, public.notifications, public.audit_logs
from authenticated;

-- Reference data & history: read-only for clients.
revoke insert, update on public.permissions, public.role_permissions from authenticated;
revoke insert, update on public.test_result_revisions, public.audit_logs from authenticated;
revoke update on public.sample_events from authenticated;
revoke insert on public.companies, public.company_settings, public.profiles, public.notifications from authenticated;

-- Column-level update grants
revoke update on public.profiles from authenticated;
grant update (full_name, phone, job_title, avatar_path, locale, last_company_id) on public.profiles to authenticated;

-- company status (active/suspended/archived) is controlled by the platform only
revoke update on public.companies from authenticated;
grant update (name, legal_name, tax_number, tax_office) on public.companies to authenticated;

revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Numbering counters are advanced only by the numbering function
revoke update on public.number_sequences from authenticated;
grant update (prefix, format, padding, reset_policy, is_active) on public.number_sequences to authenticated;

-- ---------------------------------------------------------------------
-- private helper EXECUTE grants (needed because RLS expressions and
-- invoker triggers run with the caller's privileges)
-- ---------------------------------------------------------------------
revoke execute on all functions in schema private from public;
grant execute on function
  private.active_company_ids(),
  private.staff_company_ids(),
  private.company_ids_with_permission(text),
  private.has_permission(uuid, text),
  private.accessible_plant_ids(),
  private.customer_scope(),
  private.visible_profile_ids(),
  private.next_document_number(uuid, uuid, text)
to authenticated, service_role;
