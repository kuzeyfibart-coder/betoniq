import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { Icons } from '@/components/icons';
import { CrewArt, EmptyState, SpecimensArt } from '@/components/illustrations';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton, cx } from '@/components/ui';
import { fractionLabel, listAggregates, listPlantOptions, listTests, requestTime, type TestView } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';

import { NewAggregateForm } from './aggregate-forms';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('aggregate.metaTitle') };
}

const DAY = 86_400_000;

function ResultChip({ test, locale, t }: { test: TestView | undefined; locale: 'tr' | 'en'; t: Awaited<ReturnType<typeof getT>> }) {
  if (!test || !test.calc) return <span className="text-xs text-concrete-400">—</span>;
  const value =
    test.code === 'AGG_SIEVE'
      ? `${t('aggregate.fines')} %${formatNumber((test.calc as { finesPct: number }).finesPct, locale)}`
      : `MB ${formatNumber((test.calc as { mbValue: number }).mbValue, locale, 2)}`;
  const tone = test.conformity === 'conforming' ? 'success' : test.conformity === 'nonconforming' ? 'danger' : 'neutral';
  return (
    <span className="flex flex-col items-start gap-1">
      <Badge tone={tone}>{value}</Badge>
      <span className="text-[11px] text-concrete-400">{formatDate(locale, test.tested_at, 'short')}</span>
    </span>
  );
}

async function AggregatesContent() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const [aggregates, tests, plants] = await Promise.all([
    listAggregates(company.company_id),
    listTests(company.company_id, { limit: 300 }),
    listPlantOptions(company.company_id),
  ]);
  if (!aggregates || !tests) return <Alert tone="error">{t('aggregate.loadError')}</Alert>;

  const canWrite = permissions.has('aggregate.write');
  const valid = tests.filter((x) => x.status !== 'invalidated');
  const last = (id: string, code: TestView['code']) => valid.find((x) => x.aggregate_source_id === id && x.code === code);
  const now = requestTime();
  const overdue = (a: (typeof aggregates)[number]) => {
    if (!a.is_active || !a.test_interval_days) return false;
    const latest = valid.find((x) => x.aggregate_source_id === a.id);
    return !latest?.tested_at || now - Date.parse(latest.tested_at) > a.test_interval_days * DAY;
  };
  const active = aggregates.filter((a) => a.is_active);
  const bad30 = valid.filter((x) => x.conformity === 'nonconforming' && x.tested_at && now - Date.parse(x.tested_at) <= 30 * DAY).length;

  return (
    <>
      <PageBand
        image="/img/beton-doku.jpg"
        title={t('aggregate.title')}
        description={t('aggregate.intro')}
        stats={[
          { label: t('aggregate.statActive'), value: active.length },
          { label: t('aggregate.statOverdue'), value: active.filter(overdue).length },
          { label: t('aggregate.statBad30'), value: bad30 },
        ]}
        actions={
          canWrite && active.length > 0 ? (
            <>
              <Link href="/dashboard/aggregate/sieve" className="press inline-flex h-10 items-center gap-2 rounded-lg bg-accent-500 px-4 text-sm font-semibold text-graphite-950 hover:bg-accent-400">
                <Icons.sieve width={18} height={18} /> {t('aggregate.newSieve')}
              </Link>
              <Link href="/dashboard/aggregate/methylene-blue" className="press inline-flex h-10 items-center gap-2 rounded-lg bg-white/10 px-4 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/15">
                <Icons.drop width={18} height={18} /> {t('aggregate.newMb')}
              </Link>
            </>
          ) : undefined
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t('aggregate.listTitle')} description={t('aggregate.listIntro')} />
          {aggregates.length === 0 ? (
            <EmptyState art={<SpecimensArt />} title={t('aggregate.emptyTitle')} text={canWrite ? t('aggregate.emptyWriter') : t('aggregate.emptyReader')} />
          ) : (
            <ul className="divide-y divide-concrete-200">
              {aggregates.map((a) => {
                const fraction = fractionLabel(a.size_fraction);
                const late = overdue(a);
                const hasLimits = (a.limits.sieve?.length ?? 0) > 0 || a.limits.maxFinesPct != null || a.limits.maxMbValue != null;
                return (
                  <li key={a.id}>
                    <Link href={`/dashboard/aggregate/${a.id}`} className="lift -mx-2 flex flex-wrap items-center gap-4 rounded-xl px-2 py-4 hover:bg-concrete-50">
                      <span
                        aria-hidden="true"
                        className={cx(
                          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                          a.is_active ? 'bg-graphite-900 text-accent-400' : 'bg-concrete-100 text-concrete-400',
                        )}
                      >
                        <Icons.aggregate />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 font-semibold text-graphite-900">
                          {a.name}
                          {fraction ? (
                            <span className="font-display rounded-md bg-concrete-100 px-2 py-0.5 text-xs font-bold text-graphite-700">{fraction}</span>
                          ) : null}
                          {!a.is_active ? <Badge tone="neutral">{t('aggregate.archived')}</Badge> : null}
                          {late ? <Badge tone="warning">{t('aggregate.overdue')}</Badge> : null}
                          {!hasLimits && a.is_active ? <Badge tone="neutral">{t('aggregate.noLimitsBadge')}</Badge> : null}
                        </span>
                        <span className="mt-0.5 block text-sm text-concrete-500">
                          {t(`aggregate.types.${a.material_type}` as MessageKey)}
                          {a.supplier_name ? ` · ${a.supplier_name}` : ''}
                        </span>
                      </span>
                      <span className="flex gap-6">
                        <span>
                          <span className="mb-1 block text-[11px] text-concrete-400">{t('aggregate.nav.sieve')}</span>
                          <ResultChip test={last(a.id, 'AGG_SIEVE')} locale={locale} t={t} />
                        </span>
                        <span>
                          <span className="mb-1 block text-[11px] text-concrete-400">{t('aggregate.nav.mb')}</span>
                          <ResultChip test={last(a.id, 'AGG_METHYLENE_BLUE')} locale={locale} t={t} />
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card className="xl:sticky xl:top-24">
          <CardHeader title={t('aggregate.newTitle')} description={t('aggregate.newIntro')} />
          {canWrite ? (
            <NewAggregateForm plants={plants} />
          ) : (
            <EmptyState art={<CrewArt />} title={t('team.adminRequiredTitle')} text={t('aggregate.writerRequired')} />
          )}
        </Card>
      </div>
    </>
  );
}

export default function AggregatesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <AggregatesContent />
    </Suspense>
  );
}
