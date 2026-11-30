import type { SieveResult } from '@betoniq/calculations';
import { formatDate, type MessageKey } from '@betoniq/shared';
import { uuidSchema } from '@betoniq/validation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { GradingChart, TrendChart } from '@/components/aggregate-charts';
import { Icons } from '@/components/icons';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { fractionLabel, getAggregate, listPlantOptions, listTests, toClientTest } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';

import { EditAggregateForm, LimitsForm } from '../aggregate-forms';
import { TestList } from '../test-list';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('aggregate.metaTitle') };
}

async function AggregateDetail({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { company, permissions }, t, locale] = await Promise.all([params, requireActiveCompany(), getT(), getLocale()]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const [aggregate, tests, plants] = await Promise.all([
    getAggregate(company.company_id, id),
    listTests(company.company_id, { aggregateId: id, limit: 100 }),
    listPlantOptions(company.company_id),
  ]);
  if (!aggregate) notFound();
  if (!tests) return <Alert tone="error">{t('aggregate.loadError')}</Alert>;

  const canWrite = permissions.has('aggregate.write');
  const fraction = fractionLabel(aggregate.size_fraction);
  const valid = tests.filter((x) => x.status !== 'invalidated');
  const sieveTests = valid.filter((x) => x.code === 'AGG_SIEVE' && x.calc).slice(0, 5);
  const mbTests = valid
    .filter((x) => x.code === 'AGG_METHYLENE_BLUE' && x.calc)
    .slice(0, 20)
    .reverse();
  const envelope = (aggregate.limits.sieve ?? []).map((l) => ({ sizeMm: l.sizeMm, min: l.minPassingPct ?? null, max: l.maxPassingPct ?? null }));
  const sieves = [...new Set(sieveTests.flatMap((x) => (x.calc as SieveResult).rows.map((r) => r.sizeMm)))];

  return (
    <>
      <Link href="/dashboard/aggregate" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-concrete-500 hover:text-graphite-900">
        <Icons.arrowRight width={16} height={16} className="rotate-180" /> {t('aggregate.backToList')}
      </Link>
      <PageBand
        image="/img/beton-doku.jpg"
        title={fraction ? `${aggregate.name} · ${fraction}` : aggregate.name}
        description={[t(`aggregate.types.${aggregate.material_type}` as MessageKey), aggregate.supplier_name, aggregate.quarry_location]
          .filter(Boolean)
          .join(' · ')}
        stats={[
          { label: t('aggregate.nav.sieve'), value: tests.filter((x) => x.code === 'AGG_SIEVE').length },
          { label: t('aggregate.nav.mb'), value: tests.filter((x) => x.code === 'AGG_METHYLENE_BLUE').length },
        ]}
        actions={
          canWrite && aggregate.is_active ? (
            <>
              <Link href={`/dashboard/aggregate/sieve?a=${aggregate.id}`} className="press inline-flex h-10 items-center gap-2 rounded-lg bg-accent-500 px-4 text-sm font-semibold text-graphite-950 hover:bg-accent-400">
                <Icons.sieve width={18} height={18} /> {t('aggregate.newSieve')}
              </Link>
              <Link href={`/dashboard/aggregate/methylene-blue?a=${aggregate.id}`} className="press inline-flex h-10 items-center gap-2 rounded-lg bg-white/10 px-4 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/15">
                <Icons.drop width={18} height={18} /> {t('aggregate.newMb')}
              </Link>
            </>
          ) : undefined
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-5">
        <div className="space-y-6 xl:col-span-3">
          <Card>
            <CardHeader title={t('aggregate.gradingCurve')} description={t('aggregate.gradingHistoryIntro')} />
            {sieveTests.length > 0 && sieves.length >= 2 ? (
              <GradingChart
                sieves={sieves}
                envelope={envelope}
                locale={locale}
                title={t('aggregate.gradingCurve')}
                series={sieveTests.map((x, i) => ({
                  id: x.id,
                  label: formatDate(locale, x.tested_at, 'short'),
                  points: (x.calc as SieveResult).rows,
                  highlight: i === 0,
                }))}
              />
            ) : (
              <p className="text-sm text-concrete-500">{t('aggregate.noSieveYet')}</p>
            )}
            {sieveTests.length > 1 ? <p className="mt-2 text-xs text-concrete-500">{t('aggregate.chartLegend')}</p> : null}
          </Card>
          <Card>
            <CardHeader title={t('aggregate.mbTrend')} />
            {mbTests.length > 0 ? (
              <TrendChart
                locale={locale}
                unit="g/kg"
                title={t('aggregate.mbTrend')}
                limit={aggregate.limits.maxMbValue ?? null}
                points={mbTests.map((x) => ({
                  id: x.id,
                  label: formatDate(locale, x.tested_at, 'short').slice(0, 5),
                  value: (x.calc as { mbValue: number }).mbValue,
                  bad: x.conformity === 'nonconforming',
                }))}
              />
            ) : (
              <p className="text-sm text-concrete-500">{t('aggregate.noMbYet')}</p>
            )}
          </Card>
          <Card>
            <CardHeader title={t('aggregate.allTests')} />
            {tests.length === 0 ? (
              <p className="text-sm text-concrete-500">{t('aggregate.noTestsYet')}</p>
            ) : (
              <TestList tests={tests.map(toClientTest)} canWrite={canWrite} showAggregate={false} />
            )}
          </Card>
        </div>
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title={t('aggregate.limitsTitle')} />
            <LimitsForm value={aggregate} readOnly={!canWrite} />
          </Card>
          {canWrite ? (
            <Card>
              <CardHeader title={t('aggregate.editTitle')} />
              <EditAggregateForm value={aggregate} plants={plants} />
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

export default function AggregateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <AggregateDetail params={params} />
    </Suspense>
  );
}
