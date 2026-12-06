import { daysLeft, type MessageKey, type Permission } from '@betoniq/shared';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';

import { DemoBanner, DemoOffer } from '@/components/demo-offer';
import { Icons } from '@/components/icons';
import { SetupGuide } from '@/components/setup-guide';
import { TodayPanel, TodayPanelSkeleton } from '@/components/today-panel';
import { Card, CardHeader, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('dashboard.metaTitle') };
}

/** Permissions grouped by area for a compact overview. */
const PERMISSION_GROUPS: { title: MessageKey; items: Permission[] }[] = [
  { title: 'dashboard.groupManagement', items: ['company.manage', 'members.manage', 'plants.manage', 'settings.manage'] },
  { title: 'dashboard.groupRecords', items: ['customers.write', 'projects.write', 'deliveries.write', 'samples.write', 'documents.write', 'ebis.write'] },
  { title: 'dashboard.groupLab', items: ['lab.write', 'lab.approve', 'devices.manage', 'aggregate.write'] },
  { title: 'dashboard.groupFieldQuality', items: ['field.write', 'quality.write', 'reports.manage', 'reports.run', 'audit.read'] },
];

async function WelcomeHero() {
  const [{ company, subscription, permissions }, t] = await Promise.all([requireActiveCompany(), getT()]);
  const name = company.display_name ?? company.company_name;
  const canInvite = permissions.has('members.manage');
  const canPlants = permissions.has('plants.manage');
  const trialDays = subscription?.status === 'trialing' ? daysLeft(subscription.trial_ends_at) : null;

  return (
    <section className="relative mb-6 overflow-hidden rounded-xl bg-graphite-950 text-white shadow-sm">
      <Image
        src="/img/pompa-gunbatimi.webp"
        alt={t('dashboard.heroAlt')}
        fill
        loading="eager"
        sizes="(min-width: 1280px) 1200px, 100vw"
        className="object-cover object-[center_45%]"
      />
      <div className="absolute inset-0 bg-linear-to-r from-graphite-950/90 via-graphite-950/40 to-transparent" />
      <div className="relative flex min-h-72 flex-col justify-end gap-6 p-6 sm:min-h-80 sm:p-8 lg:min-h-96 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <p className="text-sm font-medium text-accent-400">{t('dashboard.welcome')}</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{name}</h1>
          <p className="mt-2 text-sm leading-6 text-concrete-200">
            {t('dashboard.signedInAs', { role: t(`roles.${company.role}`) })}
          </p>
          {trialDays !== null ? (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-lime-400" aria-hidden="true" />
              {t('dashboard.trialLeft', { days: trialDays })}
            </p>
          ) : null}
        </div>
        {canInvite || canPlants ? (
        <div className="flex flex-wrap gap-3">
          {canInvite ? (
          <Link
            href="/dashboard/team"
            className="inline-flex h-10 items-center rounded-md bg-accent-500 px-4 text-sm font-semibold text-page transition-colors hover:bg-accent-400"
          >
            {t('dashboard.inviteTeam')}
          </Link>
          ) : null}
          {canPlants ? (
          <Link
            href="/dashboard/plants"
            className="inline-flex h-10 items-center rounded-md border border-white/25 bg-white/5 px-4 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/15"
          >
            {t('dashboard.managePlants')}
          </Link>
          ) : null}
        </div>
        ) : null}
      </div>
    </section>
  );
}

async function PermissionsCard() {
  const [{ company, permissions }, t] = await Promise.all([requireActiveCompany(), getT()]);
  const total = PERMISSION_GROUPS.reduce((n, g) => n + g.items.length, 0);
  const granted = PERMISSION_GROUPS.reduce((n, g) => n + g.items.filter((p) => permissions.has(p)).length, 0);
  return (
    <Card>
      <CardHeader title={t('dashboard.permissionsTitle')} description={t('dashboard.permissionsSummary', { role: t(`roles.${company.role}`), granted, total })} />
      <div className="space-y-4">
        {PERMISSION_GROUPS.map((g) => {
          const mine = g.items.filter((p) => permissions.has(p));
          return (
            <div key={g.title}>
              <p className="text-xs font-medium text-ink-muted">{t(g.title)}</p>
              {mine.length > 0 ? (
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {mine.map((p) => (
                    <li key={p} className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-link">
                      <Icons.check width={12} height={12} strokeWidth={3} />
                      {t(`permissions.${p}`)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-ink-muted">{t('dashboard.noPermissionInGroup')}</p>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-5 border-t border-line pt-3 text-xs text-ink-soft">{t('dashboard.permissionsNote')}</p>
    </Card>
  );
}

async function DemoNotice() {
  const { company, companies } = await requireActiveCompany();
  if (!company.is_demo) return null;
  return <DemoBanner hasRealCompany={companies.some((c) => !c.is_demo)} />;
}

/** Same rule as the phone: offer the sample company while the real one has no samples yet. */
async function DemoOfferNotice() {
  const { company, companies } = await requireActiveCompany();
  if (company.is_demo || companies.some((c) => c.is_demo)) return null;
  const supabase = await createSupabaseServerClient();
  const { count } = await supabase
    .from('samples')
    .select('id', { count: 'exact', head: true })
    .eq('company_id', company.company_id)
    .is('deleted_at', null);
  if (count !== 0) return null;
  return (
    <div className="mb-6">
      <DemoOffer />
    </div>
  );
}

export default async function DashboardPage() {
  const t = await getT();
  return (
    <>
      <Suspense fallback={null}>
        <DemoNotice />
      </Suspense>

      <Suspense fallback={<Skeleton className="mb-6 h-56 w-full rounded-xl" />}>
        <WelcomeHero />
      </Suspense>

      <Suspense fallback={null}>
        <DemoOfferNotice />
      </Suspense>

      <Suspense fallback={null}>
        <SetupGuide />
      </Suspense>

      <h2 className="mb-4 text-xl font-bold text-ink">{t('today.title')}</h2>
      <Suspense fallback={<TodayPanelSkeleton />}>
        <TodayPanel />
      </Suspense>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Suspense fallback={<Skeleton className="h-72" />}>
            <PermissionsCard />
          </Suspense>
        </div>
        <div className="rounded-xl border border-dashed border-line bg-surface-alt p-4 text-sm text-ink-soft">
          {t('dashboard.ebisNoteStart')} <strong>{t('dashboard.ebisNoteStrong')}</strong> {t('dashboard.ebisNoteEnd')}
        </div>
      </div>
    </>
  );
}
