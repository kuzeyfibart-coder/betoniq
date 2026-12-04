import type { MessageKey } from '@betoniq/shared';
import Link from 'next/link';

import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { Icons } from './icons';
import { cx } from './ui';

type Step = {
  title: MessageKey;
  hint: MessageKey;
  done: boolean;
  href: string;
  /** Whether the current user can complete this step. */
  allowed: boolean;
};

/** Progress ring: completed steps out of total, drawn as an arc. */
function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const pct = total === 0 ? 0 : done / total;
  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="7" className="text-surface-alt" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          stroke={pct === 1 ? '#e6d787' : '#06bcb3'}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display tabular text-2xl font-bold text-ink">
          {done}
          <span className="text-base font-medium text-ink-muted">/{total}</span>
        </span>
      </div>
    </div>
  );
}

/**
 * Set-up checklist built from the company's real data (no placeholders):
 * contact details, logo, report title, plants, team and the user's own profile.
 */
export async function SetupGuide() {
  const [{ user, company, permissions, subscription }, t] = await Promise.all([requireActiveCompany(), getT()]);
  if (company.is_demo) return null; // the sample company has nothing to set up
  const supabase = await createSupabaseServerClient();
  const [{ data: settings }, { data: profile }] = await Promise.all([
    supabase.from('company_settings').select('logo_path, phone, address, report_title').eq('company_id', company.company_id).single(),
    supabase.from('profiles').select('full_name, job_title').eq('id', user.id).single(),
  ]);

  const canSettings = permissions.has('settings.manage');
  const steps: Step[] = [
    {
      title: 'setup.contact',
      hint: 'setup.contactHint',
      done: Boolean(settings?.phone || settings?.address),
      href: '/dashboard/settings',
      allowed: canSettings,
    },
    {
      title: 'setup.logo',
      hint: 'setup.logoHint',
      done: Boolean(settings?.logo_path),
      href: '/dashboard/settings',
      allowed: canSettings,
    },
    {
      title: 'setup.report',
      hint: 'setup.reportHint',
      done: Boolean(settings?.report_title),
      href: '/dashboard/settings',
      allowed: canSettings,
    },
    {
      title: 'setup.plants',
      hint: 'setup.plantsHint',
      done: Number(subscription?.active_plants ?? 0) > 0,
      href: '/dashboard/plants',
      allowed: permissions.has('plants.manage'),
    },
    {
      title: 'setup.team',
      hint: 'setup.teamHint',
      done: Number(subscription?.members ?? 0) > 1,
      href: '/dashboard/team',
      allowed: permissions.has('members.manage'),
    },
    {
      title: 'setup.profile',
      hint: 'setup.profileHint',
      done: Boolean(profile?.full_name && profile?.job_title),
      href: '/dashboard/profile',
      allowed: true,
    },
  ];
  const done = steps.filter((s) => s.done).length;
  const complete = done === steps.length;
  // Once everything is set up the guide steps aside for the daily panel.
  if (complete) return null;

  return (
    <section className="mb-8 rounded-2xl border border-line bg-surface p-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
        <div className="flex items-center gap-5 lg:w-72 lg:shrink-0">
          <ProgressRing done={done} total={steps.length} />
          <div>
            <h2 className="text-lg font-bold text-ink">{complete ? t('setup.titleDone') : t('setup.title')}</h2>
            <p className="mt-1 text-sm text-ink-soft">
              {complete ? t('setup.introDone') : t('setup.intro')}
            </p>
          </div>
        </div>
        <ul className="grid flex-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {steps.map((s) => {
            const content = (
              <>
                <span
                  aria-hidden="true"
                  className={cx(
                    'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                    s.done ? 'bg-accent-500 text-page' : 'border-2 border-line',
                  )}
                >
                  {s.done ? <Icons.check width={14} height={14} strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block text-sm font-semibold', s.done ? 'text-ink-soft line-through decoration-concrete-300' : 'text-ink')}>
                    {t(s.title)}
                    <span className="sr-only">{s.done ? ` ${t('setup.done')}` : ''}</span>
                  </span>
                  <span className="block text-xs text-ink-soft">
                    {!s.done && !s.allowed ? t('setup.adminDoes') : t(s.hint)}
                  </span>
                </span>
                {!s.done && s.allowed ? (
                  <Icons.arrowRight width={16} height={16} className="mt-1 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-400" />
                ) : null}
              </>
            );
            return (
              <li key={s.title}>
                {!s.done && s.allowed ? (
                  <Link href={s.href} className="lift group flex items-start gap-3 rounded-xl border border-line p-3 hover:border-accent-500">
                    {content}
                  </Link>
                ) : (
                  <div className="flex items-start gap-3 rounded-xl border border-transparent bg-surface-alt p-3">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
