/**
 * Trial reminder selection (migration 0800). Sending itself (pg_net +
 * Resend + Vault) only exists on Supabase; here we test what is due, to
 * whom, and that nothing is sent twice.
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

type Notice = { company_id: string; kind: string; days_left: number; recipients: string[] };

async function setTrialEnd(companyId: string, sql: string): Promise<void> {
  await db.admin(`update public.company_subscriptions set trial_ends_at = ${sql}, status = 'trialing' where company_id = $1`, [companyId]);
}

async function collect(now = 'now()'): Promise<Notice[]> {
  return db.admin<Notice>(`select company_id, kind, days_left, recipients from private.collect_trial_notices(${now})`);
}

function forCompany(rows: Notice[], companyId: string): Notice[] {
  return rows.filter((r) => r.company_id === companyId);
}

describe('trial reminders', () => {
  it('sends the 7-day notice once, only to active company admins', async () => {
    await setTrialEnd(f.companyB, `now() + interval '100 days'`); // keep B out of the way
    await setTrialEnd(f.companyA, `now() + interval '6 days 12 hours'`);
    const first = forCompany(await collect(), f.companyA);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ kind: 'trial_7d', days_left: 7 });
    expect(first[0]?.recipients).toEqual(['alice@example.test']); // bob/dave/... are not admins
    expect(forCompany(await collect(), f.companyA)).toEqual([]); // never twice
  });

  it('moves on to the 3-day and 1-day notices, then the expiry notice', async () => {
    await setTrialEnd(f.companyA, `now() + interval '2 days'`);
    expect(forCompany(await collect(), f.companyA).map((r) => r.kind)).toEqual(['trial_3d']);
    await setTrialEnd(f.companyA, `now() + interval '5 hours'`);
    expect(forCompany(await collect(), f.companyA).map((r) => r.kind)).toEqual(['trial_1d']);
    await setTrialEnd(f.companyA, `now() - interval '1 hour'`);
    const expired = forCompany(await collect(), f.companyA);
    expect(expired.map((r) => r.kind)).toEqual(['trial_expired']);
    expect(expired[0]?.days_left).toBe(0);
    expect(forCompany(await collect(), f.companyA)).toEqual([]);
  });

  it('sends only the most urgent notice when several are due', async () => {
    await setTrialEnd(f.companyB, `now() + interval '20 hours'`);
    expect(forCompany(await collect(), f.companyB).map((r) => r.kind)).toEqual(['trial_1d']);
  });

  it('restarts the cycle when a trial is extended', async () => {
    await setTrialEnd(f.companyA, `now() + interval '6 days'`);
    expect(forCompany(await collect(), f.companyA).map((r) => r.kind)).toEqual(['trial_7d']);
  });

  it('ignores paid, archived and long-expired companies', async () => {
    await db.admin(`update public.company_subscriptions set status = 'active', trial_ends_at = now() + interval '2 days' where company_id = $1`, [
      f.companyB,
    ]);
    expect(forCompany(await collect(), f.companyB)).toEqual([]);
    await setTrialEnd(f.companyA, `now() - interval '10 days'`);
    expect(forCompany(await collect(), f.companyA)).toEqual([]);
  });

  it('is not callable by clients', async () => {
    await expect(db.as(U.alice, `select * from private.collect_trial_notices()`)).rejects.toThrow(/permission denied/i);
    await expect(db.as(U.alice, `select private.send_trial_notices()`)).rejects.toThrow(/permission denied/i);
  });

  it('renders Turkish subjects and escapes the company name', async () => {
    const [c] = await db.admin<{ subject: string; html: string }>(
      `select * from private.trial_notice_content('A&B <Beton>', 'trial_3d', 3)`,
    );
    expect(c?.subject).toBe('BetonIQ - Deneme sürenizin bitmesine 3 gün kaldı');
    expect(c?.html).toContain('A&amp;B &lt;Beton&gt;');
    expect(c?.html).not.toContain('<Beton>');
    const [e] = await db.admin<{ subject: string }>(`select subject from private.trial_notice_content('X', 'trial_expired', 0)`);
    expect(e?.subject).toBe('BetonIQ - Deneme süreniz sona erdi');
  });

  it('renders English for an en-US recipient', async () => {
    const [c] = await db.admin<{ subject: string; html: string }>(
      `select * from private.trial_notice_content('Acme', 'trial_7d', 7, 'en-US')`,
    );
    expect(c?.subject).toBe('BetonIQ - 7 days left in your trial');
    expect(c?.html).toContain('<html lang="en">');
    expect(c?.html).toContain('Profile → Subscription');
    const [e] = await db.admin<{ subject: string }>(`select subject from private.trial_notice_content('X', 'trial_expired', 0, 'en')`);
    expect(e?.subject).toBe('BetonIQ - Your trial has ended');
  });
});
