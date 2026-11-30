import { daysLeft, type MessageKey, type Permission } from '@betoniq/shared';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons, type IconName } from '@/components/icons';
import { SetupGuide } from '@/components/setup-guide';
import { Card, CardHeader, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';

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

const MODULES: { title: MessageKey; icon: IconName; text: MessageKey; image: string; position: string; href?: string }[] = [
  {
    title: 'aggregate.title',
    icon: 'aggregate',
    text: 'aggregate.moduleText',
    image: '/img/beton-doku.jpg',
    position: 'object-center',
    href: '/dashboard/aggregate',
  },
  {
    title: 'dashboard.moduleSamples' as MessageKey,
    icon: 'sample' as IconName,
    text: 'dashboard.moduleSamplesText' as MessageKey,
    image: '/img/kupler.jpg',
    position: 'object-[70%_60%]',
    href: '/dashboard/samples',
  },
  {
    title: 'dashboard.moduleLab' as MessageKey,
    icon: 'lab' as IconName,
    text: 'dashboard.moduleLabText' as MessageKey,
    image: '/img/lab-sicaklik.jpg',
    position: 'object-center',
    href: '/dashboard/laboratory',
  },
  {
    title: 'dashboard.moduleField' as MessageKey,
    icon: 'field' as IconName,
    text: 'dashboard.moduleFieldText' as MessageKey,
    image: '/img/ayak-beton.webp',
    position: 'object-[center_70%]',
    href: '/dashboard/field',
  },
  {
    title: 'dashboard.moduleQuality' as MessageKey,
    icon: 'quality' as IconName,
    text: 'dashboard.moduleQualityText' as MessageKey,
    image: '/img/mikser-oluk.jpg',
    href: '/dashboard/quality',
    position: 'object-[35%_center]',
  },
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
        src="/img/dokum-donati.webp"
        alt={t('dashboard.heroAlt')}
        fill
        loading="eager"
        sizes="(min-width: 1280px) 1200px, 100vw"
        className="object-cover object-[center_60%]"
      />
      <div className="absolute inset-0 bg-linear-to-r from-graphite-950 via-graphite-950/85 to-graphite-950/30" />
      <div className="relative flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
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
            className="inline-flex h-10 items-center rounded-md bg-accent-500 px-4 text-sm font-semibold text-graphite-950 transition-colors hover:bg-accent-400"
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
              <p className="text-xs font-medium text-concrete-400">{t(g.title)}</p>
              {mine.length > 0 ? (
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {mine.map((p) => (
                    <li key={p} className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-2.5 py-1 text-xs font-medium text-accent-700">
                      <Icons.check width={12} height={12} strokeWidth={3} />
                      {t(`permissions.${p}`)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-concrete-400">{t('dashboard.noPermissionInGroup')}</p>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-5 border-t border-concrete-200 pt-3 text-xs text-concrete-500">{t('dashboard.permissionsNote')}</p>
    </Card>
  );
}

export default async function DashboardPage() {
  const t = await getT();
  return (
    <>
      <Suspense fallback={<Skeleton className="mb-6 h-56 w-full rounded-xl" />}>
        <WelcomeHero />
      </Suspense>

      <Suspense fallback={<Skeleton className="mb-8 h-40 w-full rounded-2xl" />}>
        <SetupGuide />
      </Suspense>

      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-graphite-900">{t('dashboard.modulesTitle')}</h2>
          <p className="mt-1 text-sm text-concrete-500">{t('dashboard.modulesIntro')}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          {MODULES.map((m) => {
            const ModuleIcon = Icons[m.icon];
            const tileClass = 'group relative flex min-h-60 flex-col justify-end overflow-hidden rounded-xl bg-graphite-950 text-white';
            const Tile = ({ children }: { children: React.ReactNode }) =>
              m.href ? (
                <Link href={m.href} className={`lift ${tileClass}`}>
                  {children}
                </Link>
              ) : (
                <article className={tileClass}>{children}</article>
              );
            return (
            <Tile key={m.title}>
              <Image
                src={m.image}
                alt=""
                fill
                sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                className={`object-cover ${m.position} transition-transform duration-500 group-hover:scale-[1.03]`}
              />
              <div className="absolute inset-0 bg-linear-to-t from-graphite-950 via-graphite-950/70 to-graphite-950/10" />
              <span className="absolute top-4 left-4 flex h-10 w-10 items-center justify-center rounded-xl bg-graphite-950/70 text-accent-400 ring-1 ring-white/15 backdrop-blur-sm" aria-hidden="true">
                <ModuleIcon width={22} height={22} />
              </span>
              <span className="absolute top-4 right-4 flex items-center gap-1 rounded-full bg-graphite-950/70 px-2.5 py-1 text-[11px] font-semibold text-accent-400 backdrop-blur-sm">
                {m.href ? (
                  <>
                    {t('aggregate.moduleOpen')} <Icons.arrowRight width={14} height={14} />
                  </>
                ) : (
                  t('common.soon')
                )}
              </span>
              <div className="relative p-5">
                <h3 className="text-lg font-bold">{t(m.title)}</h3>
                <p className="mt-1 text-sm leading-6 text-concrete-200">{t(m.text)}</p>
              </div>
            </Tile>
            );
          })}
        </div>

        <div className="space-y-6">
          <Suspense fallback={<Skeleton className="h-72" />}>
            <PermissionsCard />
          </Suspense>
          <div className="rounded-xl border border-dashed border-concrete-300 bg-concrete-50 p-4 text-sm text-concrete-500">
            {t('dashboard.ebisNoteStart')} <strong>{t('dashboard.ebisNoteStrong')}</strong> {t('dashboard.ebisNoteEnd')}
          </div>
        </div>
      </div>
    </>
  );
}
