/**
 * Milestone 04 - aggregate cards (user limits) and aggregate tests
 * (sieve analysis, methylene blue): tenant isolation, roles, final lock.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from './db.js';
import { seedFixture, U, type Fixture } from './fixtures.js';

let db: TestDb;
let f: Fixture;
let sandA: string;
let sandB: string;
let sieveMethod: string;
let mbMethod: string;

const RLS = /row-level security/i;

beforeAll(async () => {
  db = await createTestDb();
  f = await seedFixture(db);
  sieveMethod = (await db.admin<{ id: string }>(`select id from public.test_methods where company_id is null and code = 'AGG_SIEVE'`))[0]!.id;
  mbMethod = (await db.admin<{ id: string }>(`select id from public.test_methods where company_id is null and code = 'AGG_METHYLENE_BLUE'`))[0]!.id;

  sandA = (
    await db.as<{ id: string }>(
      U.alice,
      `insert into public.aggregate_sources (company_id, plant_id, name, material_type, size_fraction, limits, test_interval_days)
       values ($1, $2, '0-4 kırma kum', 'crushed_sand', '0-4', $3, 7) returning id`,
      [f.companyA, f.plantA1, JSON.stringify({ sieve: [{ sizeMm: 4, minPassingPct: 85, maxPassingPct: 100 }], maxMbValue: 2 })],
    )
  )[0]!.id;
  sandB = (
    await db.as<{ id: string }>(
      U.erin,
      `insert into public.aggregate_sources (company_id, name, material_type, size_fraction) values ($1, 'B kum', 'natural_sand', '0-2') returning id`,
      [f.companyB],
    )
  )[0]!.id;
});

afterAll(async () => {
  await db?.close();
});

async function insertTest(userId: string, status = 'draft', method = mbMethod, source = sandA, company = f.companyA) {
  return db.as<{ id: string; status: string; tested_by: string | null }>(
    userId,
    `insert into public.aggregate_tests (company_id, plant_id, aggregate_source_id, test_method_id, tested_at, tested_by,
       raw_measurements, calc_results, calculation_method, calculation_version, conformity, status)
     values ($1, $2, $3, $4, now(), $5, '{"sample_mass_g":200,"dye_volume_ml":30}', '{"mbValue":1.5}', 'methylene_blue', '1.0.0',
       'conforming', $6) returning id, status, tested_by`,
    [company, company === f.companyA ? f.plantA1 : null, source, method, userId, status],
  );
}

describe('methods', () => {
  it('sieve analysis and methylene blue are global, readable by staff; fines is retired', async () => {
    const rows = await db.as<{ code: string; is_active: boolean }>(
      U.bob,
      `select code, is_active from public.test_methods where category = 'aggregate' order by code`,
    );
    expect(rows).toContainEqual({ code: 'AGG_SIEVE', is_active: true });
    expect(rows).toContainEqual({ code: 'AGG_METHYLENE_BLUE', is_active: true });
    expect(rows).toContainEqual({ code: 'AGG_FINES', is_active: false });
  });
});

describe('aggregate cards', () => {
  it('stores user limits and test interval', async () => {
    const rows = await db.as<{ limits: { maxMbValue: number }; test_interval_days: number }>(
      U.bob,
      `select limits, test_interval_days from public.aggregate_sources where id = $1`,
      [sandA],
    );
    expect(rows[0]?.limits.maxMbValue).toBe(2);
    expect(rows[0]?.test_interval_days).toBe(7);
  });

  it('defaults to no limits (the system never supplies limits)', async () => {
    const rows = await db.as<{ limits: object }>(U.erin, `select limits from public.aggregate_sources where id = $1`, [sandB]);
    expect(rows[0]?.limits).toEqual({});
  });

  it('rejects a non-object limits value and an out-of-range interval', async () => {
    await expect(db.as(U.alice, `update public.aggregate_sources set limits = '[]' where id = $1`, [sandA])).rejects.toThrow();
    await expect(db.as(U.alice, `update public.aggregate_sources set test_interval_days = 0 where id = $1`, [sandA])).rejects.toThrow();
  });

  it('is invisible to and not writable by another company', async () => {
    expect(await db.as(U.erin, `select id from public.aggregate_sources where id = $1`, [sandA])).toEqual([]);
    expect(await db.as(U.erin, `update public.aggregate_sources set name = 'x' where id = $1 returning id`, [sandA])).toEqual([]);
    expect(await db.as(U.alice, `select id from public.aggregate_sources where id = $1`, [sandB])).toEqual([]);
  });

  it('roles without aggregate.write cannot create cards', async () => {
    await expect(
      db.as(U.paul, `insert into public.aggregate_sources (company_id, name, material_type) values ($1, 'x kum', 'natural_sand')`, [f.companyA]),
    ).rejects.toThrow(RLS);
  });
});

describe('aggregate tests', () => {
  it('lab technician records a methylene blue test', async () => {
    const [row] = await insertTest(U.bob);
    expect(row?.status).toBe('draft');
    expect(row?.tested_by).toBe(U.bob);
  });

  it('another company cannot see or add tests to this aggregate', async () => {
    const [row] = await insertTest(U.bob);
    expect(await db.as(U.erin, `select id from public.aggregate_tests where id = $1`, [row!.id])).toEqual([]);
    await expect(insertTest(U.erin, 'draft', mbMethod, sandA, f.companyB)).rejects.toThrow();
  });

  it('production operator (no aggregate.write) cannot record tests', async () => {
    await expect(insertTest(U.paul)).rejects.toThrow(RLS);
  });

  it('rejects a non-aggregate method', async () => {
    await expect(insertTest(U.bob, 'draft', f.methodCompressive)).rejects.toThrow(/agrega deneyi değil/);
  });

  it('accepts "no_limits" as an outcome', async () => {
    const [row] = await insertTest(U.bob);
    const updated = await db.as<{ conformity: string }>(
      U.bob,
      `update public.aggregate_tests set conformity = 'no_limits' where id = $1 returning conformity`,
      [row!.id],
    );
    expect(updated[0]?.conformity).toBe('no_limits');
  });

  it('a draft can be edited and finalised', async () => {
    const [row] = await insertTest(U.bob);
    await db.as(U.bob, `update public.aggregate_tests set raw_measurements = '{"sample_mass_g":201,"dye_volume_ml":30}' where id = $1`, [row!.id]);
    const fin = await db.as<{ status: string }>(U.bob, `update public.aggregate_tests set status = 'final' where id = $1 returning status`, [row!.id]);
    expect(fin[0]?.status).toBe('final');
  });

  it('a final result cannot be edited or soft-deleted', async () => {
    const [row] = await insertTest(U.bob, 'final');
    await expect(
      db.as(U.bob, `update public.aggregate_tests set calc_results = '{"mbValue":0.5}' where id = $1`, [row!.id]),
    ).rejects.toThrow(/Kesinleşmiş/);
    await expect(db.as(U.bob, `update public.aggregate_tests set status = 'draft' where id = $1`, [row!.id])).rejects.toThrow(/Kesinleşmiş/);
    await expect(db.as(U.alice, `update public.aggregate_tests set deleted_at = now() where id = $1`, [row!.id])).rejects.toThrow(/Kesinleşmiş/);
  });

  it('a final result can be invalidated only with a reason, then it is frozen', async () => {
    const [row] = await insertTest(U.bob, 'final');
    await expect(db.as(U.bob, `update public.aggregate_tests set status = 'invalidated' where id = $1`, [row!.id])).rejects.toThrow(/gerekçe/);
    await db.as(U.bob, `update public.aggregate_tests set status = 'invalidated', invalidation_reason = 'Yanlış numune' where id = $1`, [row!.id]);
    await expect(db.as(U.bob, `update public.aggregate_tests set notes = 'x' where id = $1`, [row!.id])).rejects.toThrow(/İptal edilmiş/);
  });

  it('tests are never hard-deleted and every change is audited', async () => {
    const [row] = await insertTest(U.bob);
    await expect(db.admin(`delete from public.aggregate_tests where id = $1`, [row!.id])).rejects.toThrow(/kalıcı olarak silinemez/);
    const audit = await db.admin<{ n: number }>(
      `select count(*)::int as n from public.audit_logs where table_name = 'aggregate_tests' and record_id = $1`,
      [row!.id],
    );
    expect(audit[0]?.n).toBeGreaterThan(0);
  });
});
