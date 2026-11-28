/**
 * Multi-tenant security tests. Every query here runs as the `authenticated`
 * role with a JWT subject, i.e. exactly what a mobile/web client can do
 * through the Supabase Data API.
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

const RLS = /row-level security/i;
const DENIED = /permission denied/i;

async function ids(rows: Promise<{ id: string }[]>): Promise<string[]> {
  return (await rows).map((r) => r.id).sort();
}

// ---------------------------------------------------------------------------
describe('1. user accessing their own company', () => {
  it('admin sees own company, settings, plants, customers and samples', async () => {
    expect(await ids(db.as(U.alice, `select id from public.companies`))).toEqual([f.companyA]);
    const settings = await db.as<{ display_name: string }>(U.alice, `select display_name from public.company_settings`);
    expect(settings).toEqual([{ display_name: 'Anadolu Hazır Beton' }]);
    expect(await ids(db.as(U.alice, `select id from public.plants`))).toEqual([f.plantA1, f.plantA2].sort());
    expect(await ids(db.as(U.alice, `select id from public.customers`))).toEqual([f.customerA1, f.customerA2].sort());
    expect(await ids(db.as(U.alice, `select id from public.samples`))).toEqual([f.sampleA1, f.sampleA2].sort());
  });

  it('my_companies / my_permissions report the membership', async () => {
    const companies = await db.as<{ company_id: string; role: string }>(U.bob, `select company_id, role from public.my_companies()`);
    expect(companies).toEqual([{ company_id: f.companyA, role: 'laboratory_technician' }]);
    const perms = await db.as<{ p: string[] }>(U.bob, `select public.my_permissions($1) as p`, [f.companyA]);
    expect(perms[0]?.p).toContain('lab.write');
    expect(perms[0]?.p).not.toContain('settings.manage');
  });

  it('staff can create records in their own company (with permission)', async () => {
    const rows = await db.as<{ id: string; created_by: string }>(
      U.bob,
      `insert into public.sample_specimens (company_id, sample_id, specimen_no, planned_test_age_days)
       values ($1, $2, 1, 7) returning id, created_by`,
      [f.companyA, f.sampleA1],
    );
    expect(rows[0]?.created_by).toBe(U.bob);
  });

  it('created_by cannot be spoofed by the client', async () => {
    const rows = await db.as<{ created_by: string }>(
      U.bob,
      `insert into public.sample_specimens (company_id, sample_id, specimen_no, created_by)
       values ($1, $2, 2, $3) returning created_by`,
      [f.companyA, f.sampleA1, U.alice],
    );
    expect(rows[0]?.created_by).toBe(U.bob);
  });
});

// ---------------------------------------------------------------------------
describe('2. user attempting to access another company', () => {
  it('sees nothing of the other tenant', async () => {
    expect(await db.as(U.alice, `select id from public.companies where id = $1`, [f.companyB])).toEqual([]);
    expect(await db.as(U.alice, `select id from public.customers where company_id = $1`, [f.companyB])).toEqual([]);
    expect(await db.as(U.alice, `select id from public.samples where id = $1`, [f.sampleB1])).toEqual([]);
    expect(await db.as(U.alice, `select id from public.company_settings where company_id = $1`, [f.companyB])).toEqual([]);
    expect(await db.as(U.alice, `select id from public.memberships where company_id = $1`, [f.companyB])).toEqual([]);
    expect(await db.as(U.alice, `select id from public.profiles where id = $1`, [U.erin])).toEqual([]);
  });

  it('cannot insert into the other tenant', async () => {
    await expect(
      db.as(U.alice, `insert into public.customers (company_id, name) values ($1, 'Sızma Denemesi')`, [f.companyB]),
    ).rejects.toThrow(RLS);
  });

  it('cannot update or soft-delete rows of the other tenant', async () => {
    const updated = await db.as(U.alice, `update public.customers set name = 'Ele geçirildi' where id = $1 returning id`, [f.customerB1]);
    expect(updated).toEqual([]);
    const settings = await db.as(
      U.alice,
      `update public.company_settings set display_name = 'Ele geçirildi' where company_id = $1 returning id`,
      [f.companyB],
    );
    expect(settings).toEqual([]);
    const name = await db.admin<{ name: string }>(`select name from public.customers where id = $1`, [f.customerB1]);
    expect(name[0]?.name).toBe('Deniz Konut');
  });

  it('cannot add itself to the other company', async () => {
    await expect(
      db.as(U.alice, `insert into public.memberships (company_id, user_id, role) values ($1, $2, 'company_admin')`, [f.companyB, U.alice]),
    ).rejects.toThrow(RLS);
  });

  it('cannot read the other tenant through storage', async () => {
    await db.admin(
      `insert into storage.objects (bucket_id, name) values ('company-assets', $1), ('company-assets', $2)`,
      [`${f.companyA}/logo.png`, `${f.companyB}/logo.png`],
    );
    const objects = await db.as<{ name: string }>(U.alice, `select name from storage.objects where bucket_id = 'company-assets'`);
    expect(objects.map((o) => o.name)).toEqual([`${f.companyA}/logo.png`]);
    await expect(
      db.as(U.alice, `insert into storage.objects (bucket_id, name) values ('company-assets', $1)`, [`${f.companyB}/evil.png`]),
    ).rejects.toThrow(RLS);
  });

  it('a user with no membership sees nothing', async () => {
    for (const table of ['companies', 'plants', 'customers', 'samples', 'memberships', 'company_settings', 'audit_logs']) {
      const rows = await db.as(U.oscar, `select 1 from public.${table}`);
      expect(rows, table).toEqual([]);
    }
  });

  it('anonymous clients have no access at all', async () => {
    await expect(db.as(null, `select id from public.companies`)).rejects.toThrow(DENIED);
    await expect(db.as(null, `select public.create_company('X Beton', 'ready_mix_plant')`)).rejects.toThrow(DENIED);
  });
});

// ---------------------------------------------------------------------------
describe('3. disabled membership', () => {
  it('grants no access to company data', async () => {
    expect(await db.as(U.carol, `select id from public.companies`)).toEqual([]);
    expect(await db.as(U.carol, `select id from public.customers`)).toEqual([]);
    expect(await db.as(U.carol, `select id from public.samples`)).toEqual([]);
    expect(await db.as(U.carol, `select * from public.my_companies()`)).toEqual([]);
  });

  it('cannot create or modify records', async () => {
    await expect(
      db.as(U.carol, `insert into public.customers (company_id, name) values ($1, 'Devre dışı müşteri')`, [f.companyA]),
    ).rejects.toThrow(RLS);
    expect(await db.as(U.carol, `update public.samples set notes = 'x' where id = $1 returning id`, [f.sampleA1])).toEqual([]);
  });

  it('can still see its own membership row (to explain the state in the UI)', async () => {
    const rows = await db.as<{ status: string }>(U.carol, `select status from public.memberships`);
    expect(rows).toEqual([{ status: 'disabled' }]);
  });

  it('loses access immediately when an admin disables a membership', async () => {
    expect(await ids(db.as(U.paul, `select id from public.companies`))).toEqual([f.companyA]);
    await db.as(U.alice, `update public.memberships set status = 'disabled' where company_id = $1 and user_id = $2`, [f.companyA, U.paul]);
    expect(await db.as(U.paul, `select id from public.companies`)).toEqual([]);
    await db.as(U.alice, `update public.memberships set status = 'active' where company_id = $1 and user_id = $2`, [f.companyA, U.paul]);
  });

  it('suspending a company blocks all of its members', async () => {
    await db.admin(`update public.companies set status = 'suspended' where id = $1`, [f.companyB]);
    expect(await db.as(U.erin, `select id from public.companies`)).toEqual([]);
    expect(await db.as(U.erin, `select id from public.samples`)).toEqual([]);
    await db.admin(`update public.companies set status = 'active' where id = $1`, [f.companyB]);
  });
});

// ---------------------------------------------------------------------------
describe('4. user belonging to multiple companies', () => {
  it('sees both companies and their data', async () => {
    expect(await ids(db.as(U.dave, `select id from public.companies`))).toEqual([f.companyA, f.companyB].sort());
    const samples = await ids(db.as(U.dave, `select id from public.samples`));
    expect(samples).toEqual([f.sampleA1, f.sampleA2, f.sampleB1].sort());
  });

  it('has role-specific permissions per company', async () => {
    const a = await db.as<{ p: string[] }>(U.dave, `select public.my_permissions($1) as p`, [f.companyA]);
    const b = await db.as<{ p: string[] }>(U.dave, `select public.my_permissions($1) as p`, [f.companyB]);
    expect(a[0]?.p).toContain('audit.read');
    expect(b[0]?.p).not.toContain('audit.read');
    // QM in A may write settings, lab technician in B may not
    expect(
      await db.as(U.dave, `update public.company_settings set report_title = 'A Raporu' where company_id = $1 returning id`, [f.companyA]),
    ).toHaveLength(1);
    expect(
      await db.as(U.dave, `update public.company_settings set report_title = 'B Raporu' where company_id = $1 returning id`, [f.companyB]),
    ).toEqual([]);
  });

  it('cannot link records across companies (composite foreign keys)', async () => {
    await expect(
      db.as(
        U.dave,
        `insert into public.samples (company_id, plant_id, customer_id, sampled_at) values ($1, $2, $3, now())`,
        [f.companyA, f.plantA1, f.customerB1],
      ),
    ).rejects.toThrow(/foreign key/i);
    await expect(
      db.as(
        U.dave,
        `insert into public.samples (company_id, plant_id, sampled_at) values ($1, $2, now())`,
        [f.companyA, f.plantB1],
      ),
    ).rejects.toThrow(/foreign key/i);
    await expect(
      db.as(
        U.dave,
        `insert into public.test_sessions (company_id, sample_id, test_method_id) values ($1, $2, $3)`,
        [f.companyB, f.sampleA1, f.methodCompressive],
      ),
    ).rejects.toThrow(/foreign key/i);
  });

  it('cannot attach a project of another customer', async () => {
    await expect(
      db.as(
        U.dave,
        `insert into public.samples (company_id, plant_id, customer_id, project_id, sampled_at) values ($1, $2, $3, $4, now())`,
        [f.companyA, f.plantA1, f.customerA1, f.projectA2],
      ),
    ).rejects.toThrow(/foreign key/i);
  });

  it('cannot move a record from one company to another', async () => {
    await expect(
      db.as(U.dave, `update public.customers set company_id = $1 where id = $2`, [f.companyB, f.customerA2]),
    ).rejects.toThrow(/company_id|değiştirilemez/i);
  });
});

// ---------------------------------------------------------------------------
describe('5. unauthorized record creation and modification', () => {
  it('roles without the permission cannot create records', async () => {
    // field operator: no devices.manage
    await expect(
      db.as(U.frank, `insert into public.devices (company_id, name, device_type) values ($1, 'Pres', 'compression_machine')`, [f.companyA]),
    ).rejects.toThrow(RLS);
    // production operator: no samples.write (rejected by the numbering trigger before RLS runs)
    await expect(
      db.as(U.paul, `insert into public.samples (company_id, plant_id, sampled_at) values ($1, $2, now())`, [f.companyA, f.plantA1]),
    ).rejects.toThrow(/row-level security|yetkiniz yok/i);
    await expect(
      db.as(U.paul, `insert into public.samples (company_id, plant_id, sample_no, sampled_at) values ($1, $2, 'MANUAL-1', now())`, [f.companyA, f.plantA1]),
    ).rejects.toThrow(RLS);
    // lab technician: no customers.write in a ready-mix company
    await expect(
      db.as(U.bob, `insert into public.customers (company_id, name) values ($1, 'Yeni Müşteri')`, [f.companyA]),
    ).rejects.toThrow(RLS);
    // customer viewer: read-only
    await expect(
      db.as(U.grace, `insert into public.samples (company_id, customer_id, sampled_at) values ($1, $2, now())`, [f.companyA, f.customerA1]),
    ).rejects.toThrow(/row-level security|yetkiniz yok/i);
    await expect(
      db.as(U.grace, `insert into public.samples (company_id, customer_id, sample_no, sampled_at) values ($1, $2, 'MANUAL-2', now())`, [f.companyA, f.customerA1]),
    ).rejects.toThrow(RLS);
    // field operator: no ebis.write
    await expect(
      db.as(
        U.frank,
        `insert into public.ebis_records (company_id, sample_id, ebis_reference, transaction_type, transaction_date, created_by)
         values ($1, $2, 'EBIS-1', 'sample_registration', current_date, $3)`,
        [f.companyA, f.sampleA1, U.frank],
      ),
    ).rejects.toThrow(RLS);
  });

  it('roles without the permission cannot modify records', async () => {
    expect(
      await db.as(U.bob, `update public.company_settings set display_name = 'Değişti' where company_id = $1 returning id`, [f.companyA]),
    ).toEqual([]);
    expect(await db.as(U.bob, `update public.plants set name = 'Değişti' where id = $1 returning id`, [f.plantA1])).toEqual([]);
    expect(await db.as(U.paul, `update public.samples set notes = 'x' where id = $1 returning id`, [f.sampleA1])).toEqual([]);
  });

  it('a member cannot escalate its own role', async () => {
    const rows = await db.as(
      U.bob,
      `update public.memberships set role = 'company_admin' where user_id = $1 and company_id = $2 returning id`,
      [U.bob, f.companyA],
    );
    expect(rows).toEqual([]);
    // BEFORE INSERT trigger (only admins hand out company_admin) fires before the RLS check.
    await expect(
      db.as(U.bob, `insert into public.memberships (company_id, user_id, role) values ($1, $2, 'company_admin')`, [f.companyA, U.oscar]),
    ).rejects.toThrow(/row-level security|yalnızca bir şirket yöneticisi/i);
  });

  it('the last active company admin cannot be demoted or disabled', async () => {
    // A user can never change their own role or disable themselves...
    await expect(
      db.as(U.alice, `update public.memberships set role = 'quality_manager' where user_id = $1 and company_id = $2`, [U.alice, f.companyA]),
    ).rejects.toThrow(/kendi rolünüzü değiştiremezsiniz/i);
    await expect(
      db.as(U.alice, `update public.memberships set status = 'disabled' where user_id = $1 and company_id = $2`, [U.alice, f.companyA]),
    ).rejects.toThrow(/kendi üyeliğinizi devre dışı/i);
    // ...and not even a server-side process may remove the last active admin.
    await expect(
      db.admin(`update public.memberships set role = 'quality_manager' where user_id = $1 and company_id = $2`, [U.alice, f.companyA]),
    ).rejects.toThrow(/en az bir aktif/i);
  });

  it('company status is platform-controlled', async () => {
    await expect(
      db.as(U.alice, `update public.companies set status = 'archived' where id = $1`, [f.companyA]),
    ).rejects.toThrow(DENIED);
    expect(
      await db.as(U.alice, `update public.companies set legal_name = 'Anadolu Hazır Beton A.Ş.' where id = $1 returning id`, [f.companyA]),
    ).toHaveLength(1);
  });

  it('critical records cannot be hard-deleted, not even by the database owner', async () => {
    await expect(db.as(U.alice, `delete from public.samples where id = $1`, [f.sampleA1])).rejects.toThrow(DENIED);
    await expect(db.admin(`delete from public.samples where id = $1`, [f.sampleA1])).rejects.toThrow(/kalıcı olarak silinemez/);
  });

  it('only approvers can approve a test session', async () => {
    const [session] = await db.as<{ id: string }>(
      U.bob,
      `insert into public.test_sessions (company_id, plant_id, sample_id, test_method_id, test_age_days) values ($1, $2, $3, $4, 7) returning id`,
      [f.companyA, f.plantA1, f.sampleA1, f.methodCompressive],
    );
    await expect(
      db.as(U.bob, `update public.test_sessions set status = 'approved', approved_by = $2, approved_at = now() where id = $1`, [session!.id, U.bob]),
    ).rejects.toThrow(/onaylama yetkiniz yok/i);
    expect(
      await db.as(
        U.dave,
        `update public.test_sessions set status = 'approved', approved_by = $2, approved_at = now() where id = $1 returning id`,
        [session!.id, U.dave],
      ),
    ).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
describe('plant-level restriction', () => {
  it('a plant-restricted member only sees its plants', async () => {
    expect(await ids(db.as(U.frank, `select id from public.plants`))).toEqual([f.plantA1]);
    expect(await ids(db.as(U.frank, `select id from public.samples`))).toEqual([f.sampleA1]);
    expect(await ids(db.as(U.frank, `select id from public.deliveries`))).toEqual([f.deliveryA1]);
  });

  it('a plant-restricted member cannot write to other plants', async () => {
    await expect(
      db.as(U.frank, `insert into public.samples (company_id, plant_id, sampled_at) values ($1, $2, now())`, [f.companyA, f.plantA2]),
    ).rejects.toThrow(RLS);
  });

  it('child records follow the parent sample visibility', async () => {
    await db.as(U.bob, `insert into public.sample_specimens (company_id, sample_id, specimen_no) values ($1, $2, 1)`, [f.companyA, f.sampleA2]);
    const visibleToFrank = await db.as<{ sample_id: string }>(U.frank, `select distinct sample_id from public.sample_specimens`);
    expect(visibleToFrank.map((r) => r.sample_id)).toEqual([f.sampleA1]);
  });
});

// ---------------------------------------------------------------------------
describe('customer viewer', () => {
  it('only sees its own customer, projects, deliveries and samples', async () => {
    expect(await ids(db.as(U.grace, `select id from public.customers`))).toEqual([f.customerA1]);
    expect(await ids(db.as(U.grace, `select id from public.projects`))).toEqual([f.projectA1]);
    expect(await ids(db.as(U.grace, `select id from public.deliveries`))).toEqual([f.deliveryA1]);
    expect(await ids(db.as(U.grace, `select id from public.samples`))).toEqual([f.sampleA1]);
  });

  it('sees no laboratory, quality or audit data and no co-workers', async () => {
    for (const table of ['test_sessions', 'test_results', 'sample_specimens', 'devices', 'nonconformities', 'audit_logs', 'plants']) {
      expect(await db.as(U.grace, `select 1 from public.${table}`), table).toEqual([]);
    }
    expect(await ids(db.as(U.grace, `select id from public.profiles`))).toEqual([U.grace]);
  });
});

// ---------------------------------------------------------------------------
describe('sample numbering, history and laboratory revisions', () => {
  it('generates configurable sequential sample numbers and records history', async () => {
    const year = new Date().getUTCFullYear();
    const rows = await db.as<{ id: string; sample_no: string }>(
      U.bob,
      `insert into public.samples (company_id, plant_id, sampled_at) values ($1, $2, now()), ($1, $2, now()) returning id, sample_no`,
      [f.companyA, f.plantA1],
    );
    const numbers = rows.map((r) => r.sample_no);
    expect(numbers[0]).toMatch(new RegExp(`^NMN-(${year}|${year + 1})-\\d{5}$`));
    expect(Number(numbers[1]!.slice(-5))).toBe(Number(numbers[0]!.slice(-5)) + 1);

    const events = await db.as<{ event_type: string }>(U.bob, `select event_type from public.sample_events where sample_id = $1`, [rows[0]!.id]);
    expect(events.map((e) => e.event_type)).toEqual(['created']);
  });

  it('users may only add note events; history is append-only', async () => {
    await expect(
      db.as(
        U.bob,
        `insert into public.sample_events (company_id, sample_id, event_type, actor_id) values ($1, $2, 'status_changed', $3)`,
        [f.companyA, f.sampleA1, U.bob],
      ),
    ).rejects.toThrow(RLS);
    await db.as(
      U.bob,
      `insert into public.sample_events (company_id, sample_id, event_type, actor_id, note) values ($1, $2, 'note', $3, 'Küpler kür havuzuna alındı')`,
      [f.companyA, f.sampleA1, U.bob],
    );
    await expect(db.as(U.alice, `update public.sample_events set note = 'x'`)).rejects.toThrow(DENIED);
    await expect(db.admin(`update public.sample_events set note = 'x'`)).rejects.toThrow(/yalnızca eklemeye açıktır/);
  });

  it('preserves every revision of a laboratory result', async () => {
    const [session] = await db.as<{ id: string }>(
      U.bob,
      `insert into public.test_sessions (company_id, plant_id, sample_id, test_method_id, test_age_days) values ($1, $2, $3, $4, 28) returning id`,
      [f.companyA, f.plantA1, f.sampleA1, f.methodCompressive],
    );
    const [result] = await db.as<{ id: string }>(
      U.bob,
      `insert into public.test_results (company_id, test_session_id, raw_measurements, calc_value, calc_unit, calculation_method, calculation_version, calculated_at)
       values ($1, $2, '{"max_load_kn": 810.0, "length_mm": 150, "width_mm": 150}', 36.0, 'MPa', 'compressive_strength', '1.0.0', now())
       returning id`,
      [f.companyA, session!.id],
    );
    await db.as(U.bob, `update public.test_results set status = 'final' where id = $1`, [result!.id]);

    await expect(
      db.as(U.bob, `update public.test_results set raw_measurements = '{"max_load_kn": 812.4}' where id = $1`, [result!.id]),
    ).rejects.toThrow(/gerekçesi/);

    await db.as(
      U.bob,
      `update public.test_results set raw_measurements = '{"max_load_kn": 812.4, "length_mm": 150, "width_mm": 150}', calc_value = 36.1,
         change_reason = 'Yük değeri yanlış okunmuştu' where id = $1`,
      [result!.id],
    );

    const current = await db.as<{ revision_no: number; change_reason: string | null }>(
      U.bob, `select revision_no, change_reason from public.test_results where id = $1`, [result!.id],
    );
    expect(current[0]).toEqual({ revision_no: 3, change_reason: null });

    const revisions = await db.as<{ revision_no: number; change_reason: string | null; previous_values: { status: string } }>(
      U.bob,
      `select revision_no, change_reason, previous_values from public.test_result_revisions where test_result_id = $1 order by revision_no`,
      [result!.id],
    );
    expect(revisions.map((r) => [r.revision_no, r.previous_values.status, r.change_reason])).toEqual([
      [1, 'draft', null],
      [2, 'final', 'Yük değeri yanlış okunmuştu'],
    ]);

    await expect(
      db.as(
        U.bob,
        `insert into public.test_result_revisions (company_id, test_result_id, revision_no, previous_values) values ($1, $2, 99, '{}')`,
        [f.companyA, result!.id],
      ),
    ).rejects.toThrow(DENIED);
    await expect(db.as(U.alice, `delete from public.test_results where id = $1`, [result!.id])).rejects.toThrow(DENIED);
    // other tenants cannot see the revisions
    expect(await db.as(U.erin, `select 1 from public.test_result_revisions`)).toEqual([]);
  });

  it('records manual EBİS tracking entries in the sample history', async () => {
    await db.as(
      U.bob,
      `insert into public.ebis_records (company_id, sample_id, ebis_reference, transaction_type, transaction_date, created_by)
       values ($1, $2, 'EBIS-2026-0001', 'sample_registration', current_date, $3)`,
      [f.companyA, f.sampleA1, U.bob],
    );
    const events = await db.as<{ event_type: string }>(
      U.bob, `select event_type from public.sample_events where sample_id = $1 and event_type = 'ebis_recorded'`, [f.sampleA1],
    );
    expect(events).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
describe('audit log', () => {
  it('captures user, table, record, action and changed values', async () => {
    const [customer] = await db.as<{ id: string }>(
      U.alice, `insert into public.customers (company_id, name) values ($1, 'Denetim Müşterisi') returning id`, [f.companyA],
    );
    await db.as(U.alice, `update public.customers set name = 'Denetim Müşterisi 2' where id = $1`, [customer!.id]);

    const logs = await db.as<{
      company_id: string; user_id: string; table_name: string; action: string;
      old_values: Record<string, unknown> | null; new_values: Record<string, unknown>; changed_fields: string[] | null;
    }>(
      U.alice,
      `select company_id, user_id, table_name, action, old_values, new_values, changed_fields
       from public.audit_logs where record_id = $1 order by occurred_at, action`,
      [customer!.id],
    );
    expect(logs.map((l) => l.action)).toEqual(['INSERT', 'UPDATE']);
    expect(logs[1]).toMatchObject({
      company_id: f.companyA,
      user_id: U.alice,
      table_name: 'customers',
      old_values: { name: 'Denetim Müşterisi' },
      new_values: { name: 'Denetim Müşterisi 2' },
      changed_fields: ['name'],
    });
  });

  it('is readable only with audit.read and only for own companies', async () => {
    expect((await db.as(U.alice, `select 1 from public.audit_logs`)).length).toBeGreaterThan(0);
    expect(await db.as(U.bob, `select 1 from public.audit_logs`)).toEqual([]);
    expect(await db.as(U.erin, `select 1 from public.audit_logs where company_id = $1`, [f.companyA])).toEqual([]);
  });

  it('cannot be modified or deleted by ordinary users (nor by the owner)', async () => {
    await expect(db.as(U.alice, `update public.audit_logs set action = 'DELETE'`)).rejects.toThrow(DENIED);
    await expect(db.as(U.alice, `delete from public.audit_logs`)).rejects.toThrow(DENIED);
    await expect(
      db.as(U.alice, `insert into public.audit_logs (table_name, action) values ('x', 'INSERT')`),
    ).rejects.toThrow(DENIED);
    await expect(db.admin(`delete from public.audit_logs`)).rejects.toThrow(/yalnızca eklemeye açıktır/);
    await expect(db.admin(`truncate public.audit_logs`)).rejects.toThrow(/yalnızca eklemeye açıktır/);
  });
});
