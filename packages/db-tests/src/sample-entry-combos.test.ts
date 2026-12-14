/**
 * Every combination of optional fields the phone / web sample form can send must save,
 * and a sample saved by mistake can be removed (delete_sample).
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
  { count: 3, type: 'cube_150', age: 7, curing: 'water_tank' },
  { count: 3, type: 'cube_150', age: 28, curing: 'moist_room' },
]);

type Extra = Record<string, unknown>;
const base = (extra: Extra) => ({ company_id: f.companyA, plant_id: f.plantA1, concrete_class: 'C30/37', consistency_class: 'S4', sampled_at: '2026-12-10T08:00:00Z', ...extra });

const COMBOS: [string, Extra][] = [
  ['nothing optional', {}],
  ['customer only', { customer_name: 'Yeni Müşteri', delivery: { customer_name: 'Yeni Müşteri' } }],
  ['customer + site', { customer_name: 'Yeni Müşteri', site_name: 'Yeni Site', delivery: { customer_name: 'Yeni Müşteri', site_name: 'Yeni Site' } }],
  ['customer + site + plate + times', { customer_name: 'Yeni Müşteri', site_name: 'Yeni Site', truck_plate: '33 abc 1', truck_departure_time: '08:00', truck_arrival_time: '08:50', delivery: { customer_name: 'Yeni Müşteri', site_name: 'Yeni Site', truck_plate: '33 abc 1', departure: '08:00', arrival: '08:50' } }],
  ['site name without customer', { site_name: 'Sahipsiz Site' }],
  ['delivery note + customer', { delivery_note_no: 'IRS-9001', customer_name: 'C1', delivery: { delivery_no: 'IRS-9001', customer_name: 'C1' } }],
  ['delivery note without customer', { delivery_note_no: 'IRS-9002' }],
  ['delivery with an existing note number', { delivery_note_no: 'IRS-9001', customer_name: 'C1', delivery: { delivery_no: 'IRS-9001', customer_name: 'C1' } }],
  ['structural element only', { structural_element: 'Kolon' }],
  ['all fresh measurements', { field_measurements: { slump_mm: 180, flow_mm: 700, concrete_temp_c: 19.5, ambient_temp_c: 8, air_content_pct: 4.5 } }],
  ['flow class (SF2)', { consistency_class: 'SF2', field_measurements: { flow_mm: 720 } }],
  ['no consistency class', { consistency_class: null }],
  ['no concrete class', { concrete_class: null }],
  ['plate without times', { truck_plate: '34 zz 77' }],
  ['arrival earlier than departure (overnight)', { truck_departure_time: '23:30', truck_arrival_time: '00:20', customer_name: 'Gece', delivery: { delivery_no: 'IRS-9100', customer_name: 'Gece', departure: '23:30', arrival: '00:20' } }],
];

describe('create_sample accepts every field combination the forms can send', () => {
  for (const user of ['frank', 'alice'] as const) {
    for (const [name, extra] of COMBOS) {
      it(`${user}: ${name}`, async () => {
        const rows = await db.as<{ id: string }>(U[user], `select public.create_sample($1::jsonb, $2::jsonb) as id`, [JSON.stringify(base(extra)), PLAN]);
        expect(rows[0]?.id).toBeTruthy();
        const sp = await db.admin<{ curing_method: string }>(`select curing_method from public.sample_specimens where sample_id = $1 order by specimen_no`, [rows[0]!.id]);
        expect(sp.map((s) => s.curing_method)).toEqual(['water_tank', 'water_tank', 'water_tank', 'moist_room', 'moist_room', 'moist_room']);
      });
    }
  }

  it('customer + site without a delivery note still links the customer and site cards', async () => {
    const [r] = await db.as<{ id: string }>(U.frank, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [
      JSON.stringify(base({ customer_name: 'Kart Müşteri', site_name: 'Kart Site', delivery: { customer_name: 'Kart Müşteri', site_name: 'Kart Site' } })),
      PLAN,
    ]);
    const s = await db.admin<{ customer_id: string | null; project_id: string | null; customer_name: string; site_name: string }>(
      `select customer_id, project_id, customer_name, site_name from public.samples where id = $1`,
      [r!.id],
    );
    expect(s[0]?.customer_id).toBeTruthy();
    expect(s[0]?.project_id).toBeTruthy();
    expect(s[0]).toMatchObject({ customer_name: 'Kart Müşteri', site_name: 'Kart Site' });
  });
});

describe('delete_sample', () => {
  async function make(user: string = U.frank, extra: Extra = {}) {
    const [r] = await db.as<{ id: string }>(user, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [JSON.stringify(base({ structural_element: 'Silinecek', ...extra })), PLAN]);
    return r!.id;
  }

  it('hides the sample and its specimens, keeps the row for audit', async () => {
    const id = await make();
    await db.as(U.frank, `select public.delete_sample($1)`, [id]);
    const visible = await db.as<{ id: string }>(U.frank, `select id from public.samples where id = $1 and deleted_at is null`, [id]);
    expect(visible).toHaveLength(0);
    const kept = await db.admin<{ deleted_by: string; open_specimens: number }>(
      `select s.deleted_by, (select count(*)::int from public.sample_specimens p where p.sample_id = s.id and p.deleted_at is null) open_specimens from public.samples s where s.id = $1`,
      [id],
    );
    expect(kept[0]).toMatchObject({ deleted_by: U.frank, open_specimens: 0 });
  });

  it('a deleted sample no longer shows up as due for crushing', async () => {
    const id = await make();
    const before = await db.as<{ sample_id: string }>(U.frank, `select sample_id from public.due_sample_groups($1, null)`, [f.companyA]);
    expect(before.some((g) => g.sample_id === id)).toBe(true);
    await db.as(U.frank, `select public.delete_sample($1)`, [id]);
    const after = await db.as<{ sample_id: string }>(U.frank, `select sample_id from public.due_sample_groups($1, null)`, [f.companyA]);
    expect(after.some((g) => g.sample_id === id)).toBe(false);
  });

  it('is refused once a crushing session exists', async () => {
    const id = await make(U.frank, { sampled_at: '2026-11-01T09:00:00Z' });
    const sp = await db.admin<{ id: string }>(`select id from public.sample_specimens where sample_id = $1 and planned_test_age_days = 7 order by specimen_no`, [id]);
    const results = sp.map((s, i) => ({ specimen_id: s.id, raw: { max_load_kn: 800 + i }, value: 35.6 + i / 10, details: {} }));
    await db.as(U.bob, `select public.record_compressive_tests($1, 7, now(), 'compressive_strength', '2.0.0', $2::jsonb)`, [id, JSON.stringify(results)]);
    await expect(db.as(U.alice, `select public.delete_sample($1)`, [id])).rejects.toThrow(/silinemez/);
    const still = await db.admin<{ deleted_at: string | null }>(`select deleted_at from public.samples where id = $1`, [id]);
    expect(still[0]?.deleted_at).toBeNull();
  });
  it('another company cannot delete it', async () => {
    const id = await make();
    await expect(db.as(U.erin, `select public.delete_sample($1)`, [id])).rejects.toThrow();
    const still = await db.admin<{ deleted_at: string | null }>(`select deleted_at from public.samples where id = $1`, [id]);
    expect(still[0]?.deleted_at).toBeNull();
  });

  it('a read-only role cannot delete it', async () => {
    const id = await make();
    await expect(db.as(U.grace, `select public.delete_sample($1)`, [id])).rejects.toThrow();
  });

  it('deleting twice fails cleanly', async () => {
    const id = await make();
    await db.as(U.frank, `select public.delete_sample($1)`, [id]);
    await expect(db.as(U.frank, `select public.delete_sample($1)`, [id])).rejects.toThrow(/bulunamadı/);
  });
});

describe('demoulded_at', () => {
  it('can be set by the sampler but not before sampling time', async () => {
    const [r] = await db.as<{ id: string }>(U.frank, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [JSON.stringify(base({})), PLAN]);
    await db.as(U.frank, `update public.samples set demoulded_at = '2026-12-11T08:00:00Z' where id = $1`, [r!.id]);
    await expect(db.as(U.frank, `update public.samples set demoulded_at = '2026-12-09T08:00:00Z' where id = $1`, [r!.id])).rejects.toThrow();
  });
});
