/**
 * "Work finished" for a customer: the row and all its records stay; only is_active changes.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from './db.js';
import { seedFixture, U, type Fixture } from './fixtures.js';

let db: TestDb;
let f: Fixture;
let customerId: string;
let sampleId: string;

beforeAll(async () => {
  db = await createTestDb();
  f = await seedFixture(db);
  customerId = (await db.as<{ id: string }>(U.alice, `insert into public.customers (company_id, name) values ($1, 'İşi Biten Yapı A.Ş.') returning id`, [f.companyA]))[0]!.id;
  const sample = JSON.stringify({ company_id: f.companyA, plant_id: f.plantA1, concrete_class: 'C30/37', sampled_at: '2026-11-10T09:00:00Z', customer_id: customerId });
  sampleId = (await db.as<{ id: string }>(U.frank, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [sample, JSON.stringify([{ count: 3, type: 'cube_150', age: 28 }])]))[0]!.id;
});

afterAll(async () => {
  await db?.close();
});

const active = async () => (await db.admin<{ is_active: boolean }>(`select is_active from public.customers where id = $1`, [customerId]))[0]?.is_active;

describe('customer work finished', () => {
  it('a person with customers.write can finish and reopen; nothing else changes', async () => {
    const done = await db.as<{ id: string }>(U.alice, `update public.customers set is_active = false where id = $1 returning id`, [customerId]);
    expect(done).toHaveLength(1);
    expect(await active()).toBe(false);
    const s = await db.admin<{ n: number }>(`select count(*)::int n from public.samples where id = $1 and deleted_at is null`, [sampleId]);
    expect(s[0]?.n).toBe(1);
    const back = await db.as<{ id: string }>(U.alice, `update public.customers set is_active = true where id = $1 returning id`, [customerId]);
    expect(back).toHaveLength(1);
    expect(await active()).toBe(true);
  });

  it('recording a sample for a finished customer reopens it, also for a field operator', async () => {
    await db.as(U.alice, `update public.customers set is_active = false where id = $1`, [customerId]);
    expect(await active()).toBe(false);
    const sample = JSON.stringify({
      company_id: f.companyA,
      plant_id: f.plantA1,
      concrete_class: 'C30/37',
      sampled_at: '2026-11-11T09:00:00Z',
      delivery: { customer_name: 'İşi Biten Yapı A.Ş.' },
    });
    await db.as(U.frank, `select public.create_sample($1::jsonb, $2::jsonb)`, [sample, JSON.stringify([{ count: 1, type: 'cube_150', age: 7 }])]);
    expect(await active()).toBe(true);
  });

  it('the automatic nonconformity text uses decimal commas', async () => {
    const [s] = await db.as<{ id: string }>(U.frank, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [
      JSON.stringify({ company_id: f.companyA, plant_id: f.plantA1, concrete_class: 'C30/37', sampled_at: '2026-11-12T09:00:00Z' }),
      JSON.stringify([{ count: 1, type: 'cube_150', age: 28 }]),
    ]);
    await db.as(
      U.alice,
      `select public.approve_conformity($1, 'virgul|2026-11-12|C30/37', '2026-11-12', 'C30/37', 'Virgül', 'Y', 37, 'TS 13515 Ek B1', 'ts13515_annex_b1', '1.0.0', $2::jsonb, $3::jsonb, 'nonconforming', null)`,
      [
        f.companyA,
        JSON.stringify([{ sample_id: s!.id, sample_no: 'N1', fci: 27.1, valid: true, waiting: false }]),
        JSON.stringify({ n: 1, fcm: 27.1, minCriterion: { required: 37, ok: false, lowest: 27.1 } }),
      ],
    );
    const [nc] = await db.admin<{ description: string }>(`select description from public.nonconformities where conformity_group_key = 'virgul|2026-11-12|C30/37'`);
    expect(nc?.description).toContain('27,1 MPa');
    expect(nc?.description).not.toContain('27.1');
  });

  it('a field operator (no customers.write) and another company cannot change it', async () => {
    expect(await db.as(U.frank, `update public.customers set is_active = false where id = $1 returning id`, [customerId])).toHaveLength(0);
    expect(await db.as(U.erin, `update public.customers set is_active = false where id = $1 returning id`, [customerId])).toHaveLength(0);
    expect(await active()).toBe(true);
  });
});
