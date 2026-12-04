/**
 * Equipment calibration (device_calibrations, calibration_id on tests) and
 * persisted conformity decisions (approve_conformity).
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

async function newDevice(userId: string, name: string, company = f.companyA): Promise<string> {
  const rows = await db.as<{ id: string }>(
    userId,
    `insert into public.devices (company_id, name, device_type) values ($1, $2, 'compression_machine') returning id`,
    [company, name],
  );
  return rows[0]!.id;
}

async function calibrate(userId: string, deviceId: string, on: string, due: string, result = 'pass', company = f.companyA) {
  await db.as(
    userId,
    `insert into public.device_calibrations (company_id, device_id, calibrated_on, due_on, result, certificate_no) values ($1, $2, $3, $4, $5, 'CERT-1')`,
    [company, deviceId, on, due, result],
  );
}

async function sampleWithSpecimen(userId: string): Promise<{ sampleId: string; specimenId: string }> {
  const sample = JSON.stringify({ company_id: f.companyA, plant_id: f.plantA1, concrete_class: 'C30/37', sampled_at: '2026-11-01T09:00:00Z', site_name: 'Şantiye' });
  const plan = JSON.stringify([{ count: 1, type: 'cube_150', age: 7 }]);
  const { id } = (await db.as<{ id: string }>(userId, `select public.create_sample($1::jsonb, $2::jsonb) as id`, [sample, plan]))[0]!;
  const sp = await db.as<{ id: string }>(userId, `select id from public.sample_specimens where sample_id = $1`, [id]);
  return { sampleId: id, specimenId: sp[0]!.id };
}

async function crush(userId: string, s: { sampleId: string; specimenId: string }, testedAt: string, deviceId: string | null) {
  const results = JSON.stringify([{ specimen_id: s.specimenId, raw: { max_load_kn: 800 }, value: 35.5, details: {} }]);
  return db.as<{ id: string }>(
    userId,
    `select public.record_compressive_tests($1, 7, $2::timestamptz, 'compressive_strength', '2.0.0', $3::jsonb, null, $4) as id`,
    [s.sampleId, testedAt, results, deviceId],
  );
}

describe('device calibration', () => {
  it('a calibration updates the device card; history is append-only', async () => {
    const d = await newDevice(U.alice, 'Pres 2000 kN');
    await calibrate(U.alice, d, '2026-01-10', '2027-01-10');
    const card = await db.as<{ last_calibrated_on: string; calibration_due_on: string }>(
      U.alice,
      `select last_calibrated_on::text, calibration_due_on::text from public.devices where id = $1`,
      [d],
    );
    expect(card[0]).toEqual({ last_calibrated_on: '2026-01-10', calibration_due_on: '2027-01-10' });
    await expect(db.as(U.alice, `update public.device_calibrations set notes = 'x' where device_id = $1`, [d])).rejects.toThrow(/permission denied/i);
    await expect(db.as(U.alice, `delete from public.device_calibrations where device_id = $1`, [d])).rejects.toThrow(/permission denied/i);
  });

  it('only people who manage equipment may add calibrations, and only in their own company', async () => {
    const d = await newDevice(U.alice, 'Terazi');
    await expect(calibrate(U.frank, d, '2026-01-10', '2027-01-10')).rejects.toThrow(/row-level security/i);
    await expect(calibrate(U.erin, d, '2026-01-10', '2027-01-10', 'pass', f.companyB)).rejects.toThrow(/foreign key|violates/i);
    const seen = await db.as(U.erin, `select id from public.device_calibrations`);
    expect(seen).toHaveLength(0);
  });

  it('rejects a due date before the calibration date', async () => {
    const d = await newDevice(U.alice, 'Kumpas');
    await expect(calibrate(U.alice, d, '2026-05-01', '2026-04-01')).rejects.toThrow(/dates_check|check constraint/i);
  });

  it('a compressive test stores the calibration valid on the test day', async () => {
    const d = await newDevice(U.alice, 'Pres A');
    await calibrate(U.alice, d, '2026-01-10', '2027-01-10');
    const s = await sampleWithSpecimen(U.bob);
    const id = (await crush(U.bob, s, '2026-11-08T10:00:00Z', d))[0]!.id;
    const row = await db.as<{ device_id: string; has_cal: boolean }>(U.bob, `select device_id, calibration_id is not null as has_cal from public.test_sessions where id = $1`, [id]);
    expect(row[0]).toEqual({ device_id: d, has_cal: true });
  });

  it('an expired calibration is allowed but leaves calibration_id empty (screens flag it)', async () => {
    const d = await newDevice(U.alice, 'Pres B');
    await calibrate(U.alice, d, '2025-01-10', '2026-01-10');
    const s = await sampleWithSpecimen(U.bob);
    const id = (await crush(U.bob, s, '2026-11-08T10:00:00Z', d))[0]!.id;
    const row = await db.as<{ has_cal: boolean }>(U.bob, `select calibration_id is not null as has_cal from public.test_sessions where id = $1`, [id]);
    expect(row[0]?.has_cal).toBe(false);
  });

  it('a failed calibration takes the device out of service and it cannot be used', async () => {
    const d = await newDevice(U.alice, 'Pres C');
    await calibrate(U.alice, d, '2026-02-01', '2027-02-01', 'fail');
    const st = await db.as<{ status: string }>(U.alice, `select status from public.devices where id = $1`, [d]);
    expect(st[0]?.status).toBe('out_of_service');
    const s = await sampleWithSpecimen(U.bob);
    await expect(crush(U.bob, s, '2026-11-08T10:00:00Z', d)).rejects.toThrow(/kullanımda değil/);
  });

  it('works without equipment (optional)', async () => {
    const s = await sampleWithSpecimen(U.bob);
    const id = (await crush(U.bob, s, '2026-11-08T10:00:00Z', null))[0]!.id;
    expect(id).toBeTruthy();
  });
});

describe('approve_conformity', () => {
  const args = (decision: string, fcm = 38) => [
    f.companyA,
    '2026-11-01|Şantiye|C30/37',
    '2026-11-01',
    'C30/37',
    'Şantiye',
    'Yapı A.Ş.',
    30,
    'TS 13515 Ek B1',
    'ts13515_annex_b1',
    '1.0.0',
    JSON.stringify([{ sample_id: 'x', sample_no: 'NMN-1', fci: 38 }]),
    JSON.stringify({ n: 1, fcm }),
    decision,
    null,
  ];
  const call = (userId: string, a: unknown[]) =>
    db.as<{ id: string }>(userId, `select public.approve_conformity($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12::jsonb, $13, $14) as id`, a);

  it('a person with lab.approve stores the decision with its inputs and approver', async () => {
    const id = (await call(U.alice, args('conforming')))[0]!.id;
    const row = await db.as<{ decision: string; approved_by: string; status: string; standard_ref: string; fcm: number }>(
      U.alice,
      `select decision, approved_by, status, standard_ref, (results->>'fcm')::numeric as fcm from public.conformity_evaluations where id = $1`,
      [id],
    );
    expect(row[0]).toMatchObject({ decision: 'conforming', approved_by: U.alice, status: 'current', standard_ref: 'TS 13515 Ek B1' });
  });

  it('a new decision for the same volume supersedes the old one; nothing is deleted', async () => {
    await call(U.alice, args('conforming'));
    await call(U.alice, args('nonconforming', 31));
    const rows = await db.as<{ status: string; decision: string }>(
      U.alice,
      `select status, decision from public.conformity_evaluations where group_key = '2026-11-01|Şantiye|C30/37' order by evaluated_at, status desc`,
    );
    expect(rows.filter((r) => r.status === 'current')).toHaveLength(1);
    expect(rows.find((r) => r.status === 'current')?.decision).toBe('nonconforming');
    expect(rows.length).toBeGreaterThanOrEqual(2);
  });

  it('frozen results cannot be edited or deleted', async () => {
    const id = (await call(U.alice, args('conforming')))[0]!.id;
    await expect(db.admin(`update public.conformity_evaluations set decision = 'nonconforming' where id = $1`, [id])).rejects.toThrow(/değiştirilemez/);
    await expect(db.admin(`update public.conformity_evaluations set results = '{}'::jsonb where id = $1`, [id])).rejects.toThrow(/değiştirilemez/);
    await expect(db.admin(`delete from public.conformity_evaluations where id = $1`, [id])).rejects.toThrow();
  });

  it('technicians and field staff cannot decide; other companies cannot see decisions', async () => {
    await expect(call(U.frank, args('conforming'))).rejects.toThrow(/yetkiniz yok|row-level security/i);
    await expect(call(U.bob, args('conforming'))).rejects.toThrow(/yetkiniz yok|row-level security/i);
    const seen = await db.as(U.erin, `select id from public.conformity_evaluations`);
    expect(seen).toHaveLength(0);
  });
});

describe('test timing', () => {
  it('rejects a crush entered too early or in the future, accepts it within tolerance', async () => {
    const s = await sampleWithSpecimen(U.bob);
    // planned: 2026-11-08T09:00Z (7 days after sampling); tolerance 8 hours
    await expect(crush(U.bob, s, '2026-11-08T00:00:00Z', null)).rejects.toThrow(/henüz vakti gelmedi/);
    await expect(crush(U.bob, s, '2030-01-01T00:00:00Z', null)).rejects.toThrow(/gelecekte/);
    const rows = await crush(U.bob, s, '2026-11-08T02:00:00Z', null);
    expect(rows[0]!.id).toBeTruthy();
  });
});
