/**
 * Samples, specimens and compressive tests (create_sample / record_compressive_tests).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from './db.js';
import { seedFixture, U, type Fixture } from './fixtures.js';

let db: TestDb;
let f: Fixture;

beforeAll(async () => {
  db = await createTestDb();
  f = await seedFixture(db);
});

afterAll(async () => {
  await db?.close();
});

const PLAN = JSON.stringify([
  { count: 3, type: 'cube_150', age: 7 },
  { count: 3, type: 'cube_150', age: 28 },
]);

async function createSample(userId: string, company = f.companyA, plant: string | null = f.plantA1) {
  const sample = JSON.stringify({
    company_id: company,
    plant_id: plant,
    concrete_class: 'C30/37',
    sampled_at: '2026-11-01T09:00:00Z',
    customer_name: 'Yapı A.Ş.',
    site_name: 'Konut şantiyesi',
    delivery_note_no: 'IRS-1001',
    truck_plate: '33 abc 123',
    truck_departure_time: '08:40',
    truck_arrival_time: '09:25',
    field_measurements: { slump_mm: 150, concrete_temp_c: 18 },
  });
  const rows = await db.as<{ id: string }>(userId, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [sample, PLAN]);
  return rows[0]!.id;
}

describe('create_sample', () => {
  it('field operator registers a sample with numbered specimens in one go', async () => {
    const id = await createSample(U.frank);
    const s = await db.as<{ sample_no: string; status: string; customer_name: string; sampled_by: string; truck_plate: string; truck_departure_time: string; truck_arrival_time: string }>(
      U.frank,
      `select sample_no, status, customer_name, sampled_by, truck_plate, truck_departure_time::text, truck_arrival_time::text from public.samples where id = $1`,
      [id],
    );
    expect(s[0]).toMatchObject({ status: 'curing', customer_name: 'Yapı A.Ş.', sampled_by: U.frank, truck_plate: '33 ABC 123', truck_departure_time: '08:40:00', truck_arrival_time: '09:25:00' });
    expect(s[0]?.sample_no).toMatch(/^NMN-\d{4}-\d{5}$/);
    const sp = await db.as<{ specimen_no: number; planned_test_age_days: number }>(
      U.frank,
      `select specimen_no, planned_test_age_days from public.sample_specimens where sample_id = $1 order by specimen_no`,
      [id],
    );
    expect(sp.map((x) => x.planned_test_age_days)).toEqual([7, 7, 7, 28, 28, 28]);
    expect(sp.map((x) => x.specimen_no)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('is all-or-nothing: an invalid specimen row leaves no sample behind', async () => {
    const before = await db.admin<{ n: number }>(`select count(*)::int as n from public.samples`);
    await expect(
      db.as(U.frank, `select public.create_sample($1::jsonb, $2::jsonb)`, [
        JSON.stringify({ company_id: f.companyA, plant_id: f.plantA1, sampled_at: '2026-11-01T09:00:00Z' }),
        JSON.stringify([{ count: 50, type: 'cube_150', age: 7 }]),
      ]),
    ).rejects.toThrow(/1 ile 12/);
    const after = await db.admin<{ n: number }>(`select count(*)::int as n from public.samples`);
    expect(after[0]?.n).toBe(before[0]?.n);
  });

  it('respects tenant, permission and plant restrictions', async () => {
    await expect(createSample(U.erin, f.companyA)).rejects.toThrow(/row-level security|Numara üretme/i);
    await expect(createSample(U.paul)).rejects.toThrow(/row-level security|Numara üretme/i); // production operator
    await expect(createSample(U.frank, f.companyA, f.plantA2)).rejects.toThrow(/row-level security/i); // plant A1 only
  });
});

describe('record_compressive_tests', () => {
  it('lab technician records the 7-day tests; specimens become tested and the sample in testing', async () => {
    const id = await createSample(U.bob);
    const specimens = await db.as<{ id: string }>(
      U.bob,
      `select id from public.sample_specimens where sample_id = $1 and planned_test_age_days = 7 order by specimen_no`,
      [id],
    );
    const results = specimens.map((s, i) => ({ specimen_id: s.id, raw: { max_load_kn: 800 + i }, value: [35.6, 35.7, 35.8][i], details: {} }));
    await db.as(U.bob, `select public.record_compressive_tests($1, 7, now(), 'compressive_strength', '2.0.0', $2::jsonb)`, [
      id,
      JSON.stringify(results),
    ]);
    const s = await db.as<{ status: string }>(U.bob, `select status from public.samples where id = $1`, [id]);
    expect(s[0]?.status).toBe('in_testing');
    const tested = await db.as<{ n: number }>(
      U.bob,
      `select count(*)::int as n from public.sample_specimens where sample_id = $1 and status = 'tested'`,
      [id],
    );
    expect(tested[0]?.n).toBe(3);
    const values = await db.as<{ calc_value: string; status: string }>(
      U.bob,
      `select r.calc_value, r.status from public.test_results r join public.test_sessions ts on ts.id = r.test_session_id
        where ts.sample_id = $1 order by r.sequence_no`,
      [id],
    );
    expect(values.map((v) => Number(v.calc_value))).toEqual([35.6, 35.7, 35.8]);
    expect(values.every((v) => v.status === 'final')).toBe(true);

    // A specimen cannot be tested twice.
    await expect(
      db.as(U.bob, `select public.record_compressive_tests($1, 7, now(), 'compressive_strength', '2.0.0', $2::jsonb)`, [
        id,
        JSON.stringify([results[0]]),
      ]),
    ).rejects.toThrow(/zaten kırılmış/);
  });

  it('a final result can only change with a reason (revision kept)', async () => {
    const id = await createSample(U.bob);
    const [sp] = await db.as<{ id: string }>(U.bob, `select id from public.sample_specimens where sample_id = $1 limit 1`, [id]);
    await db.as(U.bob, `select public.record_compressive_tests($1, 7, now(), 'compressive_strength', '2.0.0', $2::jsonb)`, [
      id,
      JSON.stringify([{ specimen_id: sp!.id, raw: { max_load_kn: 800 }, value: 35.6, details: {} }]),
    ]);
    const [r] = await db.as<{ id: string }>(U.bob, `select id from public.test_results where sample_specimen_id = $1`, [sp!.id]);
    await expect(db.as(U.bob, `update public.test_results set calc_value = 40 where id = $1`, [r!.id])).rejects.toThrow(/gerekçesi/);
    await db.as(U.bob, `update public.test_results set calc_value = 40, change_reason = 'Yük yanlış okundu' where id = $1`, [r!.id]);
    const rev = await db.admin<{ n: number }>(`select count(*)::int as n from public.test_result_revisions where test_result_id = $1`, [r!.id]);
    expect(rev[0]?.n).toBe(1);
  });

  it('only lab.approve may approve a session', async () => {
    const id = await createSample(U.bob);
    const [sp] = await db.as<{ id: string }>(U.bob, `select id from public.sample_specimens where sample_id = $1 limit 1`, [id]);
    const [row] = await db.as<{ s: string }>(
      U.bob,
      `select public.record_compressive_tests($1, 7, now(), 'compressive_strength', '2.0.0', $2::jsonb) as s`,
      [id, JSON.stringify([{ specimen_id: sp!.id, raw: { max_load_kn: 800 }, value: 35.6, details: {} }])],
    );
    await expect(
      db.as(U.bob, `update public.test_sessions set status = 'approved', approved_by = $2, approved_at = now() where id = $1`, [row!.s, U.bob]),
    ).rejects.toThrow(/onaylama yetkiniz yok/);
    const ok = await db.as<{ status: string }>(
      U.alice,
      `update public.test_sessions set status = 'approved', approved_by = $2, approved_at = now() where id = $1 returning status`,
      [row!.s, U.alice],
    );
    expect(ok[0]?.status).toBe('approved');
  });

  it('another company cannot record tests on this sample', async () => {
    const id = await createSample(U.bob);
    await expect(
      db.as(U.erin, `select public.record_compressive_tests($1, 7, now(), 'compressive_strength', '2.0.0', '[{}]'::jsonb)`, [id]),
    ).rejects.toThrow(/Numune bulunamadı/);
  });
});

describe('recipes and deliveries -> sample', () => {
  it('production operator adds customer, site and delivery; the sample takes its details from the delivery', async () => {
    const [cust] = await db.as<{ id: string }>(
      U.paul,
      `insert into public.customers (company_id, name) values ($1, 'Parasayar İnşaat') returning id`,
      [f.companyA],
    );
    const [proj] = await db.as<{ id: string }>(
      U.paul,
      `insert into public.projects (company_id, customer_id, name) values ($1, $2, 'PARASAYAR RESİDANCE') returning id`,
      [f.companyA, cust!.id],
    );
    const [rec] = await db.as<{ id: string }>(
      U.alice,
      `insert into public.recipes (company_id, code, concrete_class, consistency_class, cement_kg, water_kg) values ($1, 'R-30-S4', 'C30/37', 'S4', 350, 175) returning id`,
      [f.companyA],
    );
    await expect(
      db.as(U.paul, `insert into public.recipes (company_id, code, concrete_class) values ($1, 'X', 'C25/30')`, [f.companyA]),
    ).rejects.toThrow(/row-level security/i);
    const [del] = await db.as<{ id: string }>(
      U.paul,
      `insert into public.deliveries (company_id, plant_id, customer_id, project_id, recipe_id, delivery_no, delivered_at, arrived_at,
         concrete_class, consistency_class, truck_plate, quantity_m3)
       values ($1, $2, $3, $4, $5, 'IRS-77', '2026-12-01T05:40:00Z', '2026-12-01T06:25:00Z', 'C30/37', 'S4', '33 ABC 123', 9) returning id`,
      [f.companyA, f.plantA1, cust!.id, proj!.id, rec!.id],
    );
    const [s] = await db.as<{ id: string }>(U.frank, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [
      JSON.stringify({ company_id: f.companyA, delivery_id: del!.id, sampled_at: '2026-12-01T06:40:00Z', site_name: 'yanlış yazım' }),
      JSON.stringify([{ count: 3, type: 'cube_150', age: 28 }]),
    ]);
    const row = await db.as<Record<string, string>>(
      U.frank,
      `select delivery_id, customer_name, site_name, delivery_note_no, truck_plate, concrete_class, consistency_class,
              truck_departure_time::text as dep, truck_arrival_time::text as arr, plant_id
         from public.samples where id = $1`,
      [s!.id],
    );
    expect(row[0]).toMatchObject({
      delivery_id: del!.id,
      customer_name: 'Parasayar İnşaat',
      site_name: 'PARASAYAR RESİDANCE',
      delivery_note_no: 'IRS-77',
      truck_plate: '33 ABC 123',
      concrete_class: 'C30/37',
      consistency_class: 'S4',
      dep: '08:40:00',
      arr: '09:25:00',
      plant_id: f.plantA1,
    });
  });
});

describe('delivery recorded from the sample entry', () => {
  it('field operator (no delivery/customer permission) records sample + delivery; names are matched ignoring case', async () => {
    const mk = (site: string, no: string) =>
      db.as<{ id: string }>(U.frank, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [
        JSON.stringify({
          company_id: f.companyA,
          plant_id: f.plantA1,
          concrete_class: 'C30/37',
          consistency_class: 'S4',
          sampled_at: '2026-12-01T07:00:00Z',
          delivery: { delivery_no: no, customer_name: 'Ilıcalı Yapı', site_name: site, truck_plate: '33 xy 99', departure: '09:10', arrival: '09:55' },
        }),
        JSON.stringify([{ count: 3, type: 'cube_150', age: 28 }]),
      ]);
    const [a] = await mk('ILICALI KAPLICA', 'IRS-501');
    const [b] = await mk('  ılıcalı   kaplıca ', 'IRS-502');
    const rows = await db.admin<{ project_id: string; customer_id: string; delivery_id: string; site_name: string; truck_plate: string; dep: string; arr: string }>(
      `select project_id, customer_id, delivery_id, site_name, truck_plate, truck_departure_time::text dep, truck_arrival_time::text arr
         from public.samples where id = any($1::uuid[]) order by delivery_note_no`,
      [[a!.id, b!.id]],
    );
    expect(rows[0]?.delivery_id).toBeTruthy();
    expect(rows[0]?.project_id).toBe(rows[1]?.project_id); // same site despite different spelling
    expect(rows[0]?.site_name).toBe(rows[1]?.site_name);
    expect(rows[0]).toMatchObject({ truck_plate: '33 XY 99', dep: '09:10:00', arr: '09:55:00' });
    const deliveries = await db.admin<{ n: number }>(`select count(*)::int n from public.deliveries where delivery_no in ('IRS-501','IRS-502')`);
    expect(deliveries[0]?.n).toBe(2);
  });

  it('another company cannot use it', async () => {
    await expect(
      db.as(U.erin, `select public.create_sample($1::jsonb, $2::jsonb)`, [
        JSON.stringify({ company_id: f.companyA, sampled_at: '2026-12-01T07:00:00Z', delivery: { delivery_no: 'X', customer_name: 'Y' } }),
        JSON.stringify([{ count: 1, type: 'cube_150', age: 7 }]),
      ]),
    ).rejects.toThrow(/yetkiniz yok/);
  });
});

describe('due_sample_groups (audit item Y1: no silent truncation)', () => {
  const day = (offset: number) => new Date(Date.parse('2026-12-04T09:00:00Z') + offset * 86_400_000).toISOString();
  async function mk(userId: string, company: string, sampledAt: string, plan: object[]) {
    const [r] = await db.as<{ id: string }>(userId, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [
      JSON.stringify({ company_id: company, plant_id: company === f.companyA ? f.plantA1 : null, concrete_class: 'C30/37', sampled_at: sampledAt }),
      JSON.stringify(plan),
    ]);
    return r!.id;
  }

  it('groups specimens per sample and age, computes the due date and filters by it', async () => {
    const a = await mk(U.bob, f.companyA, day(-7), [{ count: 3, type: 'cube_150', age: 7 }, { count: 3, type: 'cube_150', age: 28 }]);
    const rows = await db.as<{ sample_id: string; age_days: number; due_on: string; specimen_count: number; specimens: unknown[] }>(
      U.bob,
      `select sample_id, age_days, due_on::text due_on, specimen_count, specimens from public.due_sample_groups($1, '2026-12-04') where sample_id = $2`,
      [f.companyA, a],
    );
    expect(rows).toHaveLength(1); // the 28-day group is not due yet
    expect(rows[0]).toMatchObject({ age_days: 7, due_on: '2026-12-04', specimen_count: 3 });
    expect(rows[0]?.specimens).toHaveLength(3);
    const all = await db.as<{ age_days: number }>(U.bob, `select age_days from public.due_sample_groups($1, null) where sample_id = $2 order by age_days`, [f.companyA, a]);
    expect(all.map((x) => x.age_days)).toEqual([7, 28]);
  });

  it('is not limited to 1000 specimens: 400 samples x 6 specimens come back as 800 groups', async () => {
    const before = await db.as<{ n: number }>(U.bob, `select count(*)::int n from public.due_sample_groups($1, null)`, [f.companyA]);
    await db.admin(
      `with s as (
         insert into public.samples (company_id, plant_id, sample_no, concrete_class, sampled_at, status)
         select $1, $2, 'BULK-' || g, 'C30/37', '2026-11-01T09:00:00Z', 'curing' from generate_series(1, 400) g
         returning id)
       insert into public.sample_specimens (company_id, sample_id, specimen_no, specimen_type, planned_test_age_days, status)
       select $1, s.id, n, 'cube_150', case when n <= 3 then 7 else 28 end, 'curing' from s, generate_series(1, 6) n`,
      [f.companyA, f.plantA1],
    );
    const after = await db.as<{ n: number }>(U.bob, `select count(*)::int n from public.due_sample_groups($1, null)`, [f.companyA]);
    expect(after[0]!.n - before[0]!.n).toBe(800);
    const specimens = await db.as<{ n: number }>(U.bob, `select coalesce(sum(specimen_count),0)::int n from public.due_sample_groups($1, null)`, [f.companyA]);
    expect(specimens[0]!.n).toBeGreaterThan(2400); // well past the old 1000-row cut
  });

  it('respects tenants and drops tested or cancelled specimens', async () => {
    const own = await db.as<{ n: number }>(U.erin, `select count(*)::int n from public.due_sample_groups($1, null)`, [f.companyA]);
    expect(own[0]?.n).toBe(0); // company B cannot see company A
    const s = await mk(U.bob, f.companyA, day(-8), [{ count: 2, type: 'cube_150', age: 7 }]);
    await db.admin(`update public.samples set status = 'cancelled' where id = $1`, [s]);
    const rows = await db.as(U.bob, `select 1 from public.due_sample_groups($1, null) where sample_id = $2`, [f.companyA, s]);
    expect(rows).toHaveLength(0);
  });
});
