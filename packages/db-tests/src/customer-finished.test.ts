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

  it('a field operator (no customers.write) and another company cannot change it', async () => {
    expect(await db.as(U.frank, `update public.customers set is_active = false where id = $1 returning id`, [customerId])).toHaveLength(0);
    expect(await db.as(U.erin, `update public.customers set is_active = false where id = $1 returning id`, [customerId])).toHaveLength(0);
    expect(await active()).toBe(true);
  });
});
