/**
 * Daily e-mail digest: who gets what (private.collect_daily_digest).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from './db.js';
import { seedFixture, U, type Fixture } from './fixtures.js';

let db: TestDb;
let f: Fixture;
const NOW = `'2026-12-01T05:00:00Z'::timestamptz`; // 08:00 in Türkiye

type Digest = { user_id: string; due_today: unknown[]; overdue: unknown[]; low_results: { mean: string; fck: string }[]; actions: unknown[] };

beforeAll(async () => {
  db = await createTestDb();
  f = await seedFixture(db);
  // A sample taken 7 days ago (due today) and one 10 days ago (overdue for its 7-day specimens).
  for (const [days, cls] of [
    [7, 'C30/37'],
    [10, 'C30/37'],
  ] as const) {
    await db.as(U.bob, `select public.create_sample($1::jsonb, $2::jsonb)`, [
      JSON.stringify({ company_id: f.companyA, plant_id: f.plantA1, concrete_class: cls, sampled_at: new Date(Date.parse('2026-12-01T06:00:00Z') - days * 86_400_000).toISOString() }),
      JSON.stringify([{ count: 2, type: 'cube_150', age: 7 }]),
    ]);
  }
  // A 28-day set below fck (C30/37 cube → 37 MPa) recorded in the last 24 h.
  const [low] = await db.as<{ id: string }>(U.bob, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [
    JSON.stringify({ company_id: f.companyA, plant_id: f.plantA1, concrete_class: 'C30/37', sampled_at: '2026-11-03T06:00:00Z' }),
    JSON.stringify([{ count: 2, type: 'cube_150', age: 28 }]),
  ]);
  const specs = await db.admin<{ id: string }>(`select id from public.sample_specimens where sample_id = $1 order by specimen_no`, [low!.id]);
  await db.as(U.bob, `select public.record_compressive_tests($1, 28, '2026-12-01T04:00:00Z', 'compressive_strength', '2.0.0', $2::jsonb)`, [
    low!.id,
    JSON.stringify(specs.map((s, i) => ({ specimen_id: s.id, raw: {}, value: [34.0, 35.0][i], details: {} }))),
  ]);
  // A CAPA action due yesterday, owned by Bob.
  const [nc] = await db.as<{ id: string }>(
    U.alice,
    `insert into public.nonconformities (company_id, nc_no, title, source_type) values ($1, '', 'Düşük dayanım', 'test_result') returning id`,
    [f.companyA],
  );
  await db.as(U.alice, `insert into public.corrective_actions (company_id, nonconformity_id, description, responsible_user_id, due_on) values ($1, $2, 'Karışımı kontrol et', $3, '2026-11-30')`, [
    f.companyA,
    nc!.id,
    U.bob,
  ]);
});

afterAll(async () => {
  await db?.close();
});

const digest = () => db.admin<Digest>(`select * from private.collect_daily_digest(${NOW})`);

describe('daily digest', () => {
  it('lab technician gets crushing due today and overdue, the low result and own CAPA action', async () => {
    const bob = (await digest()).find((d) => d.user_id === U.bob);
    expect(bob?.due_today).toHaveLength(1);
    expect(bob?.overdue).toHaveLength(1);
    expect(bob?.actions).toHaveLength(1);
    expect(bob?.low_results).toHaveLength(1);
  });

  it('admin (quality) gets the low 28-day result', async () => {
    const alice = (await digest()).find((d) => d.user_id === U.alice);
    expect(alice?.low_results).toHaveLength(1);
    expect(Number(alice?.low_results[0]?.mean)).toBe(34.5);
    expect(Number(alice?.low_results[0]?.fck)).toBe(37);
  });

  it('members without anything to do, and those who opted out, get nothing', async () => {
    expect((await digest()).some((d) => d.user_id === U.paul)).toBe(false); // production operator
    await db.admin(`update public.profiles set notify_email = false where id = $1`, [U.bob]);
    expect((await digest()).some((d) => d.user_id === U.bob)).toBe(false);
  });

  it('renders the e-mail in Turkish and English', async () => {
    const [tr] = await db.admin<{ subject: string; html: string }>(
      `select * from private.digest_html('Acme', 'tr-TR', '[{"no":"NMN-1","age":7,"n":3}]', '[]', '[]', '[]')`,
    );
    expect(tr?.subject).toContain('Bugün');
    expect(tr?.html).toContain('Bugün kırılacaklar');
    const [en] = await db.admin<{ html: string }>(`select * from private.digest_html('Acme', 'en-US', '[]', '[]', '[]', '[{"nc":"DOF-1","what":"x","due":"2026-11-30"}]')`);
    expect(en?.html).toContain('CAPA actions due');
  });

  it('clients cannot call the digest functions', async () => {
    await expect(db.as(U.alice, `select * from private.collect_daily_digest()`)).rejects.toThrow(/permission denied/i);
  });
});
