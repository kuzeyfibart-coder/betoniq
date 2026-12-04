import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { EmptyState, SpecimensArt } from '@/components/illustrations';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { listAggregates, listTests, toAggregateOption, toClientTest } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { listDeviceOptions } from '@/lib/equipment';
import { getT } from '@/lib/i18n';
import { PHYSICAL_SPECS, type PhysicalSlug } from '@/lib/physical-tests';
import { todayTr } from '@/lib/samples';

import { TestList } from '../../../aggregate/test-list';
import { PhysicalForm } from './physical-form';

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }): Promise<Metadata> {
  const { kind } = await params;
  const spec = PHYSICAL_SPECS[kind as PhysicalSlug];
  return { title: spec ? (await getT())(spec.title) : (await getT())('labTests.metaTitle') };
}

async function PhysicalContent({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<{ a?: string }> }) {
  const [{ company, permissions }, t, { kind }, { a }] = await Promise.all([requireActiveCompany(), getT(), params, searchParams]);
  const spec = PHYSICAL_SPECS[kind as PhysicalSlug];
  if (!spec) notFound();
  const { today } = todayTr();
  const deviceTypes = spec.slug === 'water-absorption' ? (['scale', 'oven', 'other'] as const) : spec.slug === 'moisture' ? (['scale', 'oven', 'other'] as const) : (['scale', 'other'] as const);
  const [aggregates, tests, devices] = await Promise.all([
    listAggregates(company.company_id),
    listTests(company.company_id, { code: spec.code, limit: 30 }),
    listDeviceOptions(company.company_id, today, deviceTypes),
  ]);
  if (!aggregates || !tests) return <Alert tone="error">{t('aggregate.loadError')}</Alert>;
  const canWrite = permissions.has('aggregate.write');
  const options = aggregates.filter((x) => x.is_active).map(toAggregateOption);
  const initial = options.find((o) => o.id === a)?.id ?? (options.length === 1 ? options[0]!.id : '');

  return (
    <>
      <PageBand image="/img/lab-sicaklik.jpg" title={t(spec.title)} description={t(spec.text)} />
      {canWrite ? (
        options.length === 0 ? (
          <Card className="mb-6">
            <EmptyState art={<SpecimensArt />} title={t('aggregate.noAggregatesTitle')} text={t('aggregate.noAggregatesText')} />
            <div className="mt-4 text-center">
              <Link href="/dashboard/aggregate" className="font-semibold text-accent-700 hover:text-accent-600">
                {t('aggregate.goAddAggregate')}
              </Link>
            </div>
          </Card>
        ) : (
          <div className="mb-8">
            <PhysicalForm slug={spec.slug} aggregates={options} devices={devices} initialAggregate={initial} />
          </div>
        )
      ) : (
        <div className="mb-6">
          <Alert tone="info">{t('aggregate.readOnlyInfo')}</Alert>
        </div>
      )}
      <Card>
        <CardHeader title={t('labTests.recent')} />
        {tests.length === 0 ? <p className="text-sm text-concrete-500">{t('labTests.recentEmpty')}</p> : <TestList tests={tests.map(toClientTest)} canWrite={canWrite} />}
      </Card>
    </>
  );
}

export default function PhysicalTestPage({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<{ a?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <PhysicalContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
