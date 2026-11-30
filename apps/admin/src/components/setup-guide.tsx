import Link from 'next/link';

import { requireActiveCompany } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { Icons } from './icons';
import { cx } from './ui';

type Step = {
  title: string;
  hint: string;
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
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="7" className="text-concrete-100" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          stroke={pct === 1 ? '#c8f04a' : '#21c4c4'}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display tabular text-2xl font-bold text-graphite-900">
          {done}
          <span className="text-base font-medium text-concrete-400">/{total}</span>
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
  const { user, company, permissions, subscription } = await requireActiveCompany();
  const supabase = await createSupabaseServerClient();
  const [{ data: settings }, { data: profile }] = await Promise.all([
    supabase.from('company_settings').select('logo_path, phone, address, report_title').eq('company_id', company.company_id).single(),
    supabase.from('profiles').select('full_name, job_title').eq('id', user.id).single(),
  ]);

  const canSettings = permissions.has('settings.manage');
  const steps: Step[] = [
    {
      title: 'İletişim bilgilerini girin',
      hint: 'Telefon ve adres raporlarda görünür.',
      done: Boolean(settings?.phone || settings?.address),
      href: '/dashboard/settings',
      allowed: canSettings,
    },
    {
      title: 'Logonuzu yükleyin',
      hint: 'Raporlarda ve menüde kullanılır.',
      done: Boolean(settings?.logo_path),
      href: '/dashboard/settings',
      allowed: canSettings,
    },
    {
      title: 'Rapor başlığını belirleyin',
      hint: 'Deney raporlarının üst satırı.',
      done: Boolean(settings?.report_title),
      href: '/dashboard/settings',
      allowed: canSettings,
    },
    {
      title: 'Tesislerinizi tanımlayın',
      hint: 'Numuneler tesise bağlı tutulur.',
      done: Number(subscription?.active_plants ?? 0) > 0,
      href: '/dashboard/plants',
      allowed: permissions.has('plants.manage'),
    },
    {
      title: 'Ekibinizi davet edin',
      hint: 'Laborant ve saha personeli.',
      done: Number(subscription?.members ?? 0) > 1,
      href: '/dashboard/team',
      allowed: permissions.has('members.manage'),
    },
    {
      title: 'Profilinizi tamamlayın',
      hint: 'Adınız ve unvanınız kayıtlarda görünür.',
      done: Boolean(profile?.full_name && profile?.job_title),
      href: '/dashboard/profile',
      allowed: true,
    },
  ];
  const done = steps.filter((s) => s.done).length;
  const complete = done === steps.length;

  return (
    <section className="mb-8 rounded-2xl border border-concrete-200 bg-white p-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
        <div className="flex items-center gap-5 lg:w-72 lg:shrink-0">
          <ProgressRing done={done} total={steps.length} />
          <div>
            <h2 className="text-lg font-bold text-graphite-900">{complete ? 'Kurulum tamamlandı' : 'Başlangıç rehberi'}</h2>
            <p className="mt-1 text-sm text-concrete-500">
              {complete ? 'Şirketiniz kalite modüllerine hazır.' : 'Bu adımlar BetonIQ’yu ekibiniz için hazırlar.'}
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
                    s.done ? 'bg-accent-500 text-graphite-950' : 'border-2 border-concrete-300',
                  )}
                >
                  {s.done ? <Icons.check width={14} height={14} strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block text-sm font-semibold', s.done ? 'text-concrete-500 line-through decoration-concrete-300' : 'text-graphite-900')}>
                    {s.title}
                    <span className="sr-only">{s.done ? ' (tamamlandı)' : ''}</span>
                  </span>
                  <span className="block text-xs text-concrete-500">
                    {!s.done && !s.allowed ? 'Yöneticiniz tamamlar.' : s.hint}
                  </span>
                </span>
                {!s.done && s.allowed ? (
                  <Icons.arrowRight width={16} height={16} className="mt-1 shrink-0 text-concrete-400 transition-transform group-hover:translate-x-0.5 group-hover:text-accent-600" />
                ) : null}
              </>
            );
            return (
              <li key={s.title}>
                {!s.done && s.allowed ? (
                  <Link href={s.href} className="lift group flex items-start gap-3 rounded-xl border border-concrete-200 p-3 hover:border-accent-500">
                    {content}
                  </Link>
                ) : (
                  <div className="flex items-start gap-3 rounded-xl border border-transparent bg-concrete-50 p-3">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
