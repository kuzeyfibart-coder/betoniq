/**
 * Milestone 02: self-service onboarding, trial / read-only mode, plan
 * limits, invitations, team & plant rules, account deletion.
 * Every query runs as `authenticated` with a JWT subject (= a client).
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

let userSeq = 0;
async function newUser(name: string): Promise<string> {
  userSeq += 1;
  const id = `00000000-0000-4000-b000-${String(userSeq).padStart(12, '0')}`;
  await db.admin(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [
    id,
    `${name}@example.test`,
    JSON.stringify({ full_name: name, terms_version: '2026-11-28' }),
  ]);
  return id;
}

async function createCompany(userId: string, name: string, plantCode = 'M1'): Promise<string> {
  const [row] = await db.as<{ id: string }>(userId, `select public.create_company($1, 'ready_mix_plant', 'Merkez', $2) as id`, [
    name,
    plantCode,
  ]);
  return row!.id;
}

async function setSubscription(companyId: string, patch: string): Promise<void> {
  await db.admin(`update public.company_subscriptions set ${patch} where company_id = $1`, [companyId]);
}

function insertCustomer(userId: string, companyId: string) {
  return db.as<{ id: string }>(userId, `insert into public.customers (company_id, name) values ($1, 'Yeni Müşteri') returning id`, [
    companyId,
  ]);
}

// ---------------------------------------------------------------------------
describe('self-service sign-up and company creation', () => {
  it('records the accepted terms version from sign-up metadata', async () => {
    const id = await newUser('terms');
    const [p] = await db.admin<{ terms_version: string; terms_accepted_at: string | null }>(
      `select terms_version, terms_accepted_at from public.profiles where id = $1`,
      [id],
    );
    expect(p?.terms_version).toBe('2026-11-28');
    expect(p?.terms_accepted_at).not.toBeNull();
  });

  it('a new company starts a 7-day trial and its creator becomes admin', async () => {
    const owner = await newUser('owner1');
    const company = await createCompany(owner, 'Deneme Beton');
    const [s] = await db.as<{ plan: string; status: string; writable: boolean; days: number }>(
      owner,
      `select plan, status, writable, round(extract(epoch from (trial_ends_at - now())) / 86400) as days
       from public.my_subscription($1)`,
      [company],
    );
    expect(s).toMatchObject({ plan: 'trial', status: 'trialing', writable: true });
    expect(Number(s?.days)).toBe(7);
    const [m] = await db.as<{ role: string }>(owner, `select role from public.my_companies() where company_id = $1`, [company]);
    expect(m?.role).toBe('company_admin');
  });

  it('allows only one trial company per user until a plan has been paid', async () => {
    const owner = await newUser('owner2');
    const first = await createCompany(owner, 'İlk Şirket');
    await expect(createCompany(owner, 'İkinci Şirket')).rejects.toThrow(/deneme süresi her kullanıcı için bir şirketle sınırlıdır/i);
    await setSubscription(first, `ever_paid = true, status = 'active', plan = 'plant_1'`);
    await expect(createCompany(owner, 'İkinci Şirket')).resolves.toMatch(/[0-9a-f-]{36}/);
  });
});

// ---------------------------------------------------------------------------
describe('demo (sample) company', () => {
  async function createDemo(userId: string): Promise<string> {
    const [row] = await db.as<{ id: string }>(userId, `select public.create_demo_company() as id`);
    return row!.id;
  }

  it('opens a writable, never-expiring demo company with a plant and numbering', async () => {
    const owner = await newUser('demo1');
    const demo = await createDemo(owner);
    const [c] = await db.as<{ role: string; is_demo: boolean }>(owner, `select role, is_demo from public.my_companies() where company_id = $1`, [demo]);
    expect(c).toMatchObject({ role: 'company_admin', is_demo: true });
    const [s] = await db.as<{ plan: string; status: string; writable: boolean; trial_ends_at: string | null }>(
      owner,
      `select plan, status, writable, trial_ends_at from public.my_subscription($1)`,
      [demo],
    );
    expect(s).toMatchObject({ plan: 'unlimited', status: 'active', writable: true, trial_ends_at: null });
    expect(await db.admin(`select 1 from public.plants where company_id = $1`, [demo])).toHaveLength(1);
    expect(await db.admin(`select 1 from public.number_sequences where company_id = $1`, [demo])).toHaveLength(2);
  });

  it('does not use up the one-trial-company limit, in either order', async () => {
    const owner = await newUser('demo2');
    await createDemo(owner);
    await expect(createCompany(owner, 'Gerçek Şirket')).resolves.toMatch(/[0-9a-f-]{36}/);
    await expect(createCompany(owner, 'İkinci Gerçek')).rejects.toThrow(/deneme süresi her kullanıcı için bir şirketle sınırlıdır/i);
  });

  it('allows one active demo company per user; closing it frees the slot', async () => {
    const owner = await newUser('demo3');
    const first = await createDemo(owner);
    await expect(createDemo(owner)).rejects.toThrow(/zaten bir örnek şirketiniz var/i);
    await db.as(owner, `select public.close_company($1, 'Örnek şirket kapatıldı')`, [first]);
    expect(await db.as(owner, `select * from public.my_companies() where company_id = $1`, [first])).toEqual([]);
    await expect(createDemo(owner)).resolves.toMatch(/[0-9a-f-]{36}/);
  });

  it('keeps the demo out of trial reminder e-mails (subscription is active, not trialing)', async () => {
    const owner = await newUser('demo4');
    const demo = await createDemo(owner);
    expect(await db.admin(`select 1 from public.company_subscriptions where company_id = $1 and status = 'trialing'`, [demo])).toHaveLength(0);
  });

  it('requires a signed-in user', async () => {
    await expect(db.admin(`select public.create_demo_company()`)).rejects.toThrow(/oturum açmanız gerekir/i);
  });
});

// ---------------------------------------------------------------------------
describe('subscription state and read-only mode', () => {
  it('clients can read but never change their subscription', async () => {
    expect(await db.as(U.bob, `select status from public.company_subscriptions where company_id = $1`, [f.companyA])).toHaveLength(1);
    await expect(
      db.as(U.alice, `update public.company_subscriptions set status = 'active', plan = 'unlimited' where company_id = $1`, [f.companyA]),
    ).rejects.toThrow(DENIED);
    await expect(
      db.as(U.alice, `insert into public.company_subscriptions (company_id, status, trial_ends_at) values ($1, 'active', now())`, [
        f.companyB,
      ]),
    ).rejects.toThrow(DENIED);
    expect(await db.as(U.alice, `select 1 from public.company_subscriptions where company_id = $1`, [f.companyB])).toHaveLength(0);
  });

  it('an expired trial keeps data readable but blocks operational writes', async () => {
    await setSubscription(f.companyB, `trial_ends_at = now() - interval '1 minute'`);
    try {
      // reads still work
      expect(await db.as(U.erin, `select id from public.samples where company_id = $1`, [f.companyB])).not.toHaveLength(0);
      // operational writes are rejected
      await expect(insertCustomer(U.erin, f.companyB)).rejects.toThrow(RLS);
      expect(
        await db.as(U.erin, `update public.samples set notes = 'x' where company_id = $1 returning id`, [f.companyB]),
      ).toEqual([]);
      // administration keeps working (settings, plants)
      expect(
        await db.as(U.erin, `update public.company_settings set city = 'İzmir' where company_id = $1 returning id`, [f.companyB]),
      ).toHaveLength(1);
      // UI hints reflect the same rule
      const [s] = await db.as<{ writable: boolean }>(U.erin, `select writable from public.my_subscription($1)`, [f.companyB]);
      expect(s?.writable).toBe(false);
      const [p] = await db.as<{ perms: string[] }>(U.erin, `select public.my_permissions($1) as perms`, [f.companyB]);
      expect(p?.perms).toContain('members.manage');
      expect(p?.perms).not.toContain('samples.write');
    } finally {
      await setSubscription(f.companyB, `trial_ends_at = now() + interval '14 days'`);
    }
    await expect(insertCustomer(U.erin, f.companyB)).resolves.toHaveLength(1);
  });

  it('past_due keeps writing during the grace period only', async () => {
    await setSubscription(f.companyB, `status = 'past_due', grace_ends_at = now() + interval '3 days'`);
    await expect(insertCustomer(U.erin, f.companyB)).resolves.toHaveLength(1);
    await setSubscription(f.companyB, `grace_ends_at = now() - interval '1 second'`);
    await expect(insertCustomer(U.erin, f.companyB)).rejects.toThrow(RLS);
    await setSubscription(f.companyB, `status = 'trialing', grace_ends_at = null`);
  });

  it('read-only mode also stops document numbering', async () => {
    await setSubscription(f.companyA, `trial_ends_at = now() - interval '1 minute'`);
    try {
      await expect(
        db.as(U.bob, `insert into public.samples (company_id, plant_id, sampled_at) values ($1, $2, now())`, [f.companyA, f.plantA1]),
      ).rejects.toThrow(/row-level security|yetkiniz yok/i);
    } finally {
      await setSubscription(f.companyA, `trial_ends_at = now() + interval '14 days'`);
    }
  });
});

// ---------------------------------------------------------------------------
describe('plant rules and plan limits', () => {
  it('enforces the active plant limit of the plan', async () => {
    const owner = await newUser('plantlimit');
    const company = await createCompany(owner, 'Tesis Limit Beton'); // trial = 3 plants
    await db.as(owner, `insert into public.plants (company_id, code, name) values ($1, 'T2', 'Tesis 2'), ($1, 'T3', 'Tesis 3')`, [company]);
    await expect(
      db.as(owner, `insert into public.plants (company_id, code, name) values ($1, 'T4', 'Tesis 4')`, [company]),
    ).rejects.toThrow(/en fazla 3 aktif tesis/i);
    // archiving one frees a slot
    await db.as(owner, `update public.plants set is_active = false where company_id = $1 and code = 'T3'`, [company]);
    await expect(
      db.as(owner, `insert into public.plants (company_id, code, name) values ($1, 'T4', 'Tesis 4') returning id`, [company]),
    ).resolves.toHaveLength(1);
    // re-activating the archived one would exceed the limit again
    await expect(
      db.as(owner, `update public.plants set is_active = true where company_id = $1 and code = 'T3'`, [company]),
    ).rejects.toThrow(/en fazla 3 aktif tesis/i);
  });

  it('plant codes are immutable and the last active plant cannot be archived', async () => {
    const owner = await newUser('plantrules');
    const company = await createCompany(owner, 'Tesis Kural Beton', 'K1');
    await expect(
      db.as(owner, `update public.plants set code = 'K9' where company_id = $1`, [company]),
    ).rejects.toThrow(/tesis kodu oluşturulduktan sonra değiştirilemez/i);
    await expect(
      db.as(owner, `update public.plants set is_active = false where company_id = $1`, [company]),
    ).rejects.toThrow(/son aktif tesisi arşivlenemez/i);
  });

  it('only plants.manage can add plants', async () => {
    await expect(
      db.as(U.dave, `insert into public.plants (company_id, code, name) values ($1, 'QX', 'Yetkisiz')`, [f.companyA]),
    ).rejects.toThrow(/row-level security|en fazla/i);
  });

  it('enforces the member limit of the plan', async () => {
    const owner = await newUser('memberlimit');
    const company = await createCompany(owner, 'Üye Limit Beton');
    await setSubscription(company, `max_members = 2`);
    const u1 = await newUser('ml1');
    const u2 = await newUser('ml2');
    await db.as(owner, `insert into public.memberships (company_id, user_id, role, status) values ($1, $2, 'laboratory_technician', 'invited')`, [
      company,
      u1,
    ]);
    await expect(
      db.as(owner, `insert into public.memberships (company_id, user_id, role, status) values ($1, $2, 'laboratory_technician', 'invited')`, [
        company,
        u2,
      ]),
    ).rejects.toThrow(/en fazla 2 kullanıcı/i);
  });
});

// ---------------------------------------------------------------------------
describe('invitations', () => {
  async function invite(admin: string, companyId: string, userId: string, role = 'laboratory_technician'): Promise<string> {
    const [row] = await db.as<{ id: string }>(
      admin,
      `insert into public.memberships (company_id, user_id, role, status) values ($1, $2, $3, 'invited') returning id`,
      [companyId, userId, role],
    );
    return row!.id;
  }

  it('an invitation grants no access until it is accepted', async () => {
    const guest = await newUser('guest1');
    const membership = await invite(U.alice, f.companyA, guest);
    const [m] = await db.admin<{ invited_by: string; expires: boolean }>(
      `select invited_by, invitation_expires_at > now() + interval '6 days' as expires from public.memberships where id = $1`,
      [membership],
    );
    expect(m).toMatchObject({ invited_by: U.alice, expires: true });

    expect(await db.as(guest, `select id from public.samples where company_id = $1`, [f.companyA])).toEqual([]);
    const pending = await db.as<{ company_name: string; invited_by: string }>(guest, `select * from public.my_invitations()`);
    expect(pending).toHaveLength(1);
    expect(pending[0]?.company_name).toBe('Anadolu Hazır Beton');

    await db.as(guest, `select public.accept_invitation($1)`, [membership]);
    expect(await db.as(guest, `select id from public.samples where company_id = $1`, [f.companyA])).not.toEqual([]);
    expect(await db.as(guest, `select * from public.my_invitations()`)).toEqual([]);
  });

  it('only the invitee can accept, and expired invitations cannot be accepted', async () => {
    const guest = await newUser('guest2');
    const membership = await invite(U.alice, f.companyA, guest);
    await expect(db.as(U.oscar, `select public.accept_invitation($1)`, [membership])).rejects.toThrow(/davet bulunamadı/i);
    await db.admin(`update public.memberships set invitation_expires_at = now() - interval '1 minute' where id = $1`, [membership]);
    await expect(db.as(guest, `select public.accept_invitation($1)`, [membership])).rejects.toThrow(/davet bulunamadı veya süresi doldu/i);
    expect(await db.as(guest, `select * from public.my_invitations()`)).toEqual([]);
  });

  it('an invitee can decline', async () => {
    const guest = await newUser('guest3');
    const membership = await invite(U.alice, f.companyA, guest);
    await db.as(guest, `select public.decline_invitation($1)`, [membership]);
    const [m] = await db.admin<{ status: string; disabled_reason: string }>(
      `select status, disabled_reason from public.memberships where id = $1`,
      [membership],
    );
    expect(m).toMatchObject({ status: 'disabled', disabled_reason: 'Davet reddedildi' });
  });

  it('staff without members.manage cannot invite; only an admin can make admins', async () => {
    const guest = await newUser('guest4');
    await expect(invite(U.bob, f.companyA, guest)).rejects.toThrow(RLS);
    await expect(invite(U.dave, f.companyA, guest, 'company_admin')).rejects.toThrow(/row-level security|yalnızca bir şirket yöneticisi/i);
    await expect(invite(U.alice, f.companyA, guest, 'company_admin')).resolves.toMatch(/[0-9a-f-]{36}/);
  });

  it('cannot restrict a membership to a plant of another company', async () => {
    const guest = await newUser('guest5');
    const membership = await invite(U.alice, f.companyA, guest);
    await expect(
      db.as(U.alice, `insert into public.membership_plants (company_id, membership_id, plant_id) values ($1, $2, $3)`, [
        f.companyA,
        membership,
        f.plantB1,
      ]),
    ).rejects.toThrow(/foreign key|violates/i);
  });

  it('limits invitations per company per day', async () => {
    const owner = await newUser('ratelimit');
    const company = await createCompany(owner, 'Davet Limit Beton');
    await db.admin(
      `insert into public.memberships (company_id, user_id, role, status, invited_at)
       select $1, u.id, 'field_operator', 'invited', now()
       from (select gen_random_uuid() as id from generate_series(1, 50)) u
       cross join lateral (
         insert into auth.users (id, email) values (u.id, u.id::text || '@bulk.test') returning id
       ) x`,
      [company],
    ).catch(async () => {
      // PGlite does not support data-modifying CTE in lateral; fall back to a loop.
      for (let i = 0; i < 50; i += 1) {
        const id = await newUser(`bulk${i}`);
        await db.admin(
          `insert into public.memberships (company_id, user_id, role, status, invited_at) values ($1, $2, 'field_operator', 'invited', now())`,
          [company, id],
        );
      }
    });
    const late = await newUser('late');
    await expect(invite(owner, company, late)).rejects.toThrow(/günlük davet sınırına ulaşıldı/i);
  });

  it('lists the team only for staff of the company', async () => {
    const team = await db.as<{ email: string; role: string; status: string }>(U.bob, `select * from public.company_members($1)`, [f.companyA]);
    expect(team.map((t) => t.email)).toContain('alice@example.test');
    expect(await db.as(U.erin, `select * from public.company_members($1)`, [f.companyA])).toEqual([]);
    expect(await db.as(U.grace, `select * from public.company_members($1)`, [f.companyA])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
describe('account deletion and closing a company', () => {
  it('anonymises the profile, disables memberships and keeps records intact', async () => {
    const leaver = await newUser('leaver');
    const [m] = await db.as<{ id: string }>(
      U.alice,
      `insert into public.memberships (company_id, user_id, role, status) values ($1, $2, 'laboratory_technician', 'invited') returning id`,
      [f.companyA, leaver],
    );
    await db.as(leaver, `select public.accept_invitation($1)`, [m!.id]);
    await db.as(leaver, `update public.profiles set phone = '05001112233', job_title = 'Teknisyen' where id = $1`, [leaver]);

    await db.as(leaver, `select public.prepare_account_deletion()`);

    const [p] = await db.admin<{ full_name: string; email: string | null; phone: string | null; deleted_at: string | null }>(
      `select full_name, email, phone, deleted_at from public.profiles where id = $1`,
      [leaver],
    );
    expect(p).toMatchObject({ full_name: 'Silinmiş kullanıcı', email: null, phone: null });
    expect(p?.deleted_at).not.toBeNull();
    const [mm] = await db.admin<{ status: string }>(`select status from public.memberships where id = $1`, [m!.id]);
    expect(mm?.status).toBe('disabled');
    expect(await db.as(leaver, `select * from public.my_companies()`)).toEqual([]);
    // the auth email change that follows (soft delete) must not resurrect the email
    await db.admin(`update auth.users set email = 'deleted@deleted.invalid' where id = $1`, [leaver]);
    const [p2] = await db.admin<{ email: string | null }>(`select email from public.profiles where id = $1`, [leaver]);
    expect(p2?.email).toBeNull();
  });

  it('the only admin of a company cannot delete their account', async () => {
    await expect(db.as(U.erin, `select public.prepare_account_deletion()`)).rejects.toThrow(/tek yöneticisisiniz/i);
    const [p] = await db.admin<{ deleted_at: string | null }>(`select deleted_at from public.profiles where id = $1`, [U.erin]);
    expect(p?.deleted_at).toBeNull();
  });

  it('only an admin can close a company; data stays but access ends', async () => {
    const owner = await newUser('closer');
    const company = await createCompany(owner, 'Kapanacak Beton');
    await expect(db.as(U.bob, `select public.close_company($1, 'deneme')`, [company])).rejects.toThrow(/şirket yöneticisi olmanız gerekir/i);
    await expect(db.as(owner, `select public.close_company($1, '')`, [company])).rejects.toThrow(/gerekçesi zorunludur/i);
    await db.as(owner, `select public.close_company($1, 'İşletme kapandı')`, [company]);
    expect(await db.as(owner, `select * from public.my_companies() where company_id = $1`, [company])).toEqual([]);
    const [c] = await db.admin<{ status: string; sub: string }>(
      `select c.status, s.status as sub from public.companies c join public.company_subscriptions s on s.company_id = c.id where c.id = $1`,
      [company],
    );
    expect(c).toMatchObject({ status: 'archived', sub: 'canceled' });
    // after closing, the owner may delete their account (no longer the admin of an active company)
    await expect(db.as(owner, `select public.prepare_account_deletion()`)).resolves.toBeDefined();
  });
});
