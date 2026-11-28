/**
 * Test database driver.
 *
 * Default: an in-process PGlite (PostgreSQL compiled to WASM). The Supabase
 * platform shim is applied first, then every file in supabase/migrations in
 * lexical order - exactly the SQL that ships to production.
 *
 * Optional: set TEST_DATABASE_URL to run the same suite against a real,
 * DISPOSABLE PostgreSQL that already has the migrations applied
 * (e.g. `supabase start` + `supabase db reset`).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export type Row = Record<string, unknown>;

export interface TestDb {
  readonly driver: 'pglite' | 'postgres';
  /** Runs as the database owner (bypasses RLS) - for fixtures only. */
  admin<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Runs as role `authenticated` with JWT sub = userId (or as `anon` when userId is null). */
  as<T extends Row = Row>(userId: string | null, sql: string, params?: unknown[]): Promise<T[]>;
  close(): Promise<void>;
}

const here = dirname(fileURLToPath(import.meta.url));
export const repoRoot = resolve(here, '../../..');
export const migrationsDir = join(repoRoot, 'supabase', 'migrations');

export function listMigrationFiles(): string[] {
  return readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
}

function claimsFor(userId: string | null): { role: string; claims: string } {
  if (userId === null) {
    return { role: 'anon', claims: JSON.stringify({ role: 'anon' }) };
  }
  return {
    role: 'authenticated',
    claims: JSON.stringify({ sub: userId, role: 'authenticated', aud: 'authenticated' }),
  };
}

async function createPgliteDb(): Promise<TestDb> {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite();
  await db.waitReady;

  await db.exec(readFileSync(join(here, 'shim', 'supabase-shim.sql'), 'utf8'));
  for (const file of listMigrationFiles()) {
    try {
      await db.exec(readFileSync(join(migrationsDir, file), 'utf8'));
    } catch (error) {
      throw new Error(`Migration failed: ${file}\n${(error as Error).message}`);
    }
  }

  return {
    driver: 'pglite',
    async admin<T extends Row>(sql: string, params: unknown[] = []) {
      const res = await db.query<T>(sql, params);
      return res.rows;
    },
    async as<T extends Row>(userId: string | null, sql: string, params: unknown[] = []) {
      const { role, claims } = claimsFor(userId);
      return db.transaction(async (tx) => {
        await tx.exec(`set local role ${role}`);
        await tx.query(`select set_config('request.jwt.claims', $1, true)`, [claims]);
        const res = await tx.query<T>(sql, params);
        return res.rows;
      });
    },
    async close() {
      await db.close();
    },
  };
}

async function createPostgresDb(url: string): Promise<TestDb> {
  const pg = await import('pg');
  const client = new pg.default.Client({ connectionString: url });
  await client.connect();

  const exists = await client.query(`select to_regclass('public.samples') as t`);
  if (!exists.rows[0]?.t) {
    await client.end();
    throw new Error('TEST_DATABASE_URL database has no BetonIQ schema. Run `supabase db reset` first.');
  }

  return {
    driver: 'postgres',
    async admin<T extends Row>(sql: string, params: unknown[] = []) {
      const res = await client.query(sql, params);
      return res.rows as T[];
    },
    async as<T extends Row>(userId: string | null, sql: string, params: unknown[] = []) {
      const { role, claims } = claimsFor(userId);
      await client.query('begin');
      try {
        await client.query(`set local role ${role}`);
        await client.query(`select set_config('request.jwt.claims', $1, true)`, [claims]);
        const res = await client.query(sql, params);
        await client.query('commit');
        return res.rows as T[];
      } catch (error) {
        await client.query('rollback');
        throw error;
      }
    },
    async close() {
      await client.end();
    },
  };
}

export async function createTestDb(): Promise<TestDb> {
  const url = process.env.TEST_DATABASE_URL;
  return url ? createPostgresDb(url) : createPgliteDb();
}
