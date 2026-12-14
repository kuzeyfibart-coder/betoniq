/**
 * A nonconforming TS 13515 Ek B1 volume decision opens a nonconformity (DÖF) automatically.
 * The decision rule itself lives in packages/calculations; here only the consequence is tested.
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

async function newSample(day: string): Promise<string> {
  const sample = JSON.stringify({ company_id: f.companyA, plant_id: f.plantA1, concrete_class: 'C30/37', sampled_at: `${day}T09:00:00Z`, site_name: 'Otomatik DÖF şantiyesi' });
  const plan = JSON.stringify([{ count: 3, type: 'cube_150', age: 28 }]);
  return (await db.as<{ id: string }>(U.frank, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [sample, plan]))[0]!.id;
}

const results = (over: Record<string, unknown> = {}) => ({
  n: 1,
  fcm: 27.5,
  meanCriterion: null,
  minCriterion: { required: 30, ok: false, lowest: 27.5 },
  fck: 30,
  ...over,
});

function approve(userId: string, key: string, day: string, decision: string, sampleIds: string[], res: unknown = results()) {
  return db.as<{ id: string }>(
    userId,
    `select public.approve_conformity($1, $2, $3, 'C30/37', 'Otomatik DÖF şantiyesi', 'Yapı A.Ş.', 30, 'TS 13515 Ek B1', 'ts13515_annex_b1', '1.0.0', $4::jsonb, $5::jsonb, $6, null) as id`,
    [f.companyA, key, day, JSON.stringify(sampleIds.map((id, i) => ({ sample_id: id, sample_no: `N${i}`, fci: 27.5 + i, valid: true, waiting: false }))), JSON.stringify(res), decision],
  );
}

const openFor = (key: string) =>
  db.admin<{ id: string; nc_no: string; title: string; description: string; source_type: string; severity: string; status: string; sample_id: string | null; plant_id: string | null; detected_by: string | null }>(
    `select id, nc_no, title, description, source_type, severity, status, sample_id, plant_id, detected_by from public.nonconformities where conformity_group_key = $1 order by created_at`,
    [key],
  );

describe('automatic nonconformity from a nonconforming volume decision', () => {
  it('opens one numbered record, linked to the lowest set result, with the standard figures in the description', async () => {
    const key = 'auto-1|2026-12-01|C30/37';
    const [a, b] = [await newSample('2026-12-01'), await newSample('2026-12-01')];
    await approve(U.alice, key, '2026-12-01', 'nonconforming', [a, b]);
    const rows = await openFor(key);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ source_type: 'test_result', severity: 'major', status: 'open', sample_id: a, plant_id: f.plantA1, detected_by: U.alice });
    expect(rows[0]?.nc_no).toBeTruthy();
    expect(rows[0]?.title).toContain('C30/37');
    expect(rows[0]?.description).toContain('TS 13515 Ek B1');
    expect(rows[0]?.description).toContain('27,5');
    expect(rows[0]?.description).toContain('en az 30');
  });

  it('a conforming decision opens nothing', async () => {
    const key = 'auto-2|2026-12-02|C30/37';
    await approve(U.alice, key, '2026-12-02', 'conforming', [await newSample('2026-12-02')], results({ minCriterion: { required: 30, ok: true, lowest: 34 }, fcm: 34 }));
    expect(await openFor(key)).toHaveLength(0);
  });

  it('approving the same volume again does not open a second record while the first is open', async () => {
    const key = 'auto-3|2026-12-03|C30/37';
    const s = await newSample('2026-12-03');
    await approve(U.alice, key, '2026-12-03', 'nonconforming', [s]);
    await approve(U.alice, key, '2026-12-03', 'nonconforming', [s]);
    expect(await openFor(key)).toHaveLength(1);
  });

  it('a later conforming decision does not close the record; after it is closed a new nonconforming decision opens a new one', async () => {
    const key = 'auto-4|2026-12-04|C30/37';
    const s = await newSample('2026-12-04');
    await approve(U.alice, key, '2026-12-04', 'nonconforming', [s]);
    await approve(U.alice, key, '2026-12-04', 'conforming', [s], results({ minCriterion: { required: 30, ok: true, lowest: 34 } }));
    let rows = await openFor(key);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.status).toBe('open');
    await db.admin(`update public.nonconformities set status = 'closed', closed_at = now() where id = $1`, [rows[0]!.id]);
    await approve(U.alice, key, '2026-12-04', 'nonconforming', [s]);
    rows = await openFor(key);
    expect(rows).toHaveLength(2);
  });

  it('only a person with lab.approve can approve, so nothing is opened without that', async () => {
    const key = 'auto-5|2026-12-05|C30/37';
    const s = await newSample('2026-12-05');
    await expect(approve(U.frank, key, '2026-12-05', 'nonconforming', [s])).rejects.toThrow(/yetkiniz yok/);
    expect(await openFor(key)).toHaveLength(0);
  });

  it('the daily e-mail lists it for members who can approve, not for others, and renders in both languages', async () => {
    const key = 'auto-7|2026-12-07|C30/37';
    await approve(U.alice, key, '2026-12-07', 'nonconforming', [await newSample('2026-12-07')]);
    const rows = await db.admin<{ user_id: string; new_ncs: { nc: string; title: string }[] }>(`select user_id, new_ncs from private.collect_daily_digest(now() + interval '1 minute')`);
    const alice = rows.find((r) => r.user_id === U.alice);
    expect(alice?.new_ncs.some((n) => n.title.includes('C30/37'))).toBe(true);
    expect(rows.find((r) => r.user_id === U.frank)?.new_ncs ?? []).toHaveLength(0);
    // Older than 24 h: not listed again.
    const later = await db.admin<{ user_id: string; new_ncs: unknown[] }>(`select user_id, new_ncs from private.collect_daily_digest(now() + interval '2 days')`);
    expect(later.find((r) => r.user_id === U.alice)?.new_ncs ?? []).toHaveLength(0);
    const [tr] = await db.admin<{ html: string }>(`select * from private.digest_html('Acme', 'tr-TR', '[]', '[]', '[]', '[]', '[{"nc":"DOF-1","title":"Uygunsuz beton"}]')`);
    expect(tr?.html).toContain('Otomatik açılan uygunsuzluk');
    const [en] = await db.admin<{ html: string }>(`select * from private.digest_html('Acme', 'en-US', '[]', '[]', '[]', '[]', '[{"nc":"DOF-1","title":"x"}]')`);
    expect(en?.html).toContain('opened automatically');
  });

  it('is all-or-nothing and stays inside the tenant', async () => {
    const key = 'auto-6|2026-12-06|C30/37';
    await expect(
      db.as(U.erin, `select public.approve_conformity($1, $2, '2026-12-06', 'C30/37', 'X', 'Y', 30, 'TS 13515 Ek B1', 'ts13515_annex_b1', '1.0.0', '[{"sample_id":"x","fci":20}]'::jsonb, '{"n":1}'::jsonb, 'nonconforming', null)`, [f.companyA, key]),
    ).rejects.toThrow(/yetkiniz yok/);
    expect(await openFor(key)).toHaveLength(0);
    const evals = await db.admin<{ n: number }>(`select count(*)::int n from public.conformity_evaluations where group_key = $1`, [key]);
    expect(evals[0]?.n).toBe(0);
  });
});
