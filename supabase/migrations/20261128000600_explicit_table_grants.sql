-- =====================================================================
-- BetonIQ - Migration 0600: explicit table privileges
--
-- Supabase projects created from late 2026 no longer expose new public
-- tables to the Data API by default: pg_default_acl for role `postgres`
-- grants authenticated/service_role only TRUNCATE/REFERENCES/TRIGGER/
-- MAINTAIN and anon nothing. Migration 0400 assumed the older default
-- (ALL to anon/authenticated/service_role) and only REVOKED from it, so on
-- new projects signed-in users got "permission denied for table ...".
--
-- This migration grants the intended privileges EXPLICITLY and then
-- re-applies every restriction from 0400, so the end state is identical
-- on old and new projects. RLS (0400) still decides which ROWS are visible;
-- these grants decide which OPERATIONS/COLUMNS are possible at all.
--
-- Rule for future migrations: every new table must state its grants.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Baseline
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated, service_role;

-- service_role (server-side only, bypasses RLS) - full DML.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- authenticated - DML, narrowed below.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- anon - nothing (re-stated; harmless if already revoked).
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon;

-- ---------------------------------------------------------------------
-- 2. Re-apply the restrictions from 0400
-- ---------------------------------------------------------------------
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
