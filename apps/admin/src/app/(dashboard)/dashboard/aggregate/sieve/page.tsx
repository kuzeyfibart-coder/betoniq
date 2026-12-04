import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { SpecimensArt, EmptyState } from '@/components/illustrations';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { listAggregates, listTests, toAggregateOption, toClientTest } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { listDeviceOptions } from '@/lib/equipment';
import { getT } from '@/lib/i18n';
import { todayTr } from '@/lib/samples';

import { TestList } from '../test-list';
import { SieveForm } from './sieve-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('aggregate.sieveMetaTitle') };
}

async function SieveContent({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  const [{ company, permissions }, t, { a }] = await Promise.all([requireActiveCompany(), getT(), searchParams]);
  const [aggregates, tests, devices] = await Promise.all([
    listAggregates(company.company_id),
    listTests(company.company_id, { code: 'AGG_SIEVE', limit: 30 }),
    listDeviceOptions(company.company_id, todayTr().today, ['sieve_set', 'scale', 'oven']),
  ]);
  if (!aggregates || !tests) return <Alert tone="error">{t('aggregate.loadError')}</Alert>;
  const canWrite = permissions.has('aggregate.write');
  const options = aggregates.filter((x) => x.is_active).map(toAggregateOption);
  const initial = options.find((o) => o.id === a)?.id ?? (options.length === 1 ? options[0]!.id : '');

  return (
    <>
      <PageBand image="/img/kupler.jpg" title={t('aggregate.sieveTitle')} description={t('aggregate.sieveIntro')} />
      {canWrite ? (
        options.length === 0 ? (
          <Card className="mb-6">
            <EmptyState
              art={<SpecimensArt />}
              title={t('aggregate.noAggregatesTitle')}
              text={t('aggregate.noAggregatesText')}
            />
            <div className="mt-4 text-center">
              <Link href="/dashboard/aggregate" className="font-semibold text-accent-700 hover:text-accent-600">
                {t('aggregate.goAddAggregate')}
              </Link>
            </div>
          </Card>
        ) : (
          <div className="mb-8">
            <SieveForm aggregates={options} initialAggregate={initial} devices={devices} />
          </div>
        )
      ) : (
        <div className="mb-6">
          <Alert tone="info">{t('aggregate.readOnlyInfo')}</Alert>
        </div>
      )}
      <Card>
        <CardHeader title={t('aggregate.recentSieve')} />
        {tests.length === 0 ? (
          <p className="text-sm text-concrete-500">{t('aggregate.noTestsYet')}</p>
        ) : (
          <TestList tests={tests.map(toClientTest)} canWrite={canWrite} />
        )}
      </Card>
    </>
  );
}

export default function SievePage({ searchParams }: { searchParams: Promise<{ a?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <SieveContent searchParams={searchParams} />
    </Suspense>
  );
}
