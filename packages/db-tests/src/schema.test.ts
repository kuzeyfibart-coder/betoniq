/**
 * Structural guarantees of the schema: RLS everywhere, safe helper
 * functions, no anon access, permission matrix in sync with the apps.
 */
import { APP_ROLES, PERMISSIONS, ROLE_PERMISSIONS } from '@betoniq/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from './db.js';

let db: TestDb;

beforeAll(async () => {
  db = await createTestDb();
});

afterAll(async () => {
  await db?.close();
});

const REQUIRED_TABLES = [
  'companies', 'plants', 'profiles', 'memberships', 'company_settings',
  'customers', 'projects', 'deliveries',
  'samples', 'sample_specimens', 'sample_events',
  'devices', 'test_methods', 'test_sessions', 'test_results', 'test_result_revisions',
  'aggregate_sources', 'aggregate_tests',
  'field_inspections',
  'nonconformities', 'corrective_actions',
  'documents', 'report_templates', 'report_runs', 'ebis_records', 'notifications', 'audit_logs',
];

describe('schema', () => {
  it('contains every Milestone 01 table', async () => {
    const rows = await db.admin<{ tablename: string }>(
      `select tablename from pg_tables where schemaname = 'public'`,
    );
    const names = rows.map((r) => r.tablename);
    for (const t of REQUIRED_TABLES) expect(names, t).toContain(t);
  });

  it('has RLS enabled on every public table', async () => {
    const rows = await db.admin<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    expect(rows.map((r) => r.relname)).toEqual([]);
  });

  it('uses uuid primary keys everywhere (except the role matrix composite key)', async () => {
    const rows = await db.admin<{ table_name: string; data_type: string }>(
      `select tc.table_name, c.data_type
       from information_schema.table_constraints tc
       join information_schema.key_column_usage k
         on k.constraint_name = tc.constraint_name and k.table_schema = tc.table_schema
       join information_schema.columns c
         on c.table_schema = k.table_schema and c.table_name = k.table_name and c.column_name = k.column_name
       where tc.table_schema = 'public' and tc.constraint_type = 'PRIMARY KEY'
         and tc.table_name not in ('permissions', 'role_permissions')`,
    );
    expect(rows.length).toBeGreaterThan(25);
    for (const r of rows) expect(r.data_type, r.table_name).toBe('uuid');
  });

  it('stores all timestamps as timestamptz (UTC)', async () => {
    const rows = await db.admin<{ col: string }>(
      `select table_name || '.' || column_name as col from information_schema.columns
       where table_schema = 'public' and data_type = 'timestamp without time zone'`,
    );
    expect(rows).toEqual([]);
  });

  it('gives no table privileges to anon', async () => {
    const rows = await db.admin<{ tablename: string }>(
      `select tablename from pg_tables where schemaname = 'public'
       and (has_table_privilege('anon', format('public.%I', tablename), 'select')
         or has_table_privilege('anon', format('public.%I', tablename), 'insert')
         or has_table_privilege('anon', format('public.%I', tablename), 'update')
         or has_table_privilege('anon', format('public.%I', tablename), 'delete'))`,
    );
    expect(rows.map((r) => r.tablename)).toEqual([]);
  });

  it('defines every SECURITY DEFINER function with a fixed search_path', async () => {
    const rows = await db.admin<{ fn: string }>(
      `select n.nspname || '.' || p.proname as fn
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'private') and p.prosecdef
         and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')`,
    );
    expect(rows.map((r) => r.fn)).toEqual([]);
  });

  it('does not let PUBLIC or anon execute private helpers', async () => {
    const rows = await db.admin<{ fn: string }>(
      `select p.proname as fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'execute')`,
    );
    expect(rows.map((r) => r.fn)).toEqual([]);
  });

  it('keeps the role/permission matrix in sync with @betoniq/shared', async () => {
    const perms = await db.admin<{ key: string }>(`select key from public.permissions order by key`);
    expect(perms.map((p) => p.key)).toEqual([...PERMISSIONS].sort());

    const rows = await db.admin<{ role: string; permission: string }>(
      `select role::text, permission from public.role_permissions`,
    );
    for (const role of APP_ROLES) {
      const dbPerms = rows.filter((r) => r.role === role).map((r) => r.permission).sort();
      expect(dbPerms, role).toEqual([...ROLE_PERMISSIONS[role]].sort());
    }
  });

  it('protects critical tables with hard-delete guards and audit triggers', async () => {
    const rows = await db.admin<{ tgname: string; table: string }>(
      `select t.tgname, c.relname as table from pg_trigger t join pg_class c on c.oid = t.tgrelid
       join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not t.tgisinternal`,
    );
    const has = (table: string, trigger: string) => rows.some((r) => r.table === table && r.tgname === trigger);
    for (const t of ['samples', 'sample_specimens', 'test_sessions', 'test_results', 'ebis_records']) {
      expect(has(t, 'tg_00_no_hard_delete'), `${t} hard delete guard`).toBe(true);
      expect(has(t, 'tg_90_audit'), `${t} audit`).toBe(true);
    }
    for (const t of ['audit_logs', 'test_result_revisions', 'sample_events']) {
      expect(has(t, 'tg_00_append_only'), `${t} append-only`).toBe(true);
    }
  });
});
