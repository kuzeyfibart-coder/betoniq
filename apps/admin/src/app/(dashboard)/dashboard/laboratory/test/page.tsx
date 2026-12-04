import { formatDate } from '@betoniq/shared';
import { uuidSchema } from '@betoniq/validation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { Alert, PageHeader, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { listDeviceOptions } from '@/lib/equipment';
import { getLocale, getT } from '@/lib/i18n';
import { dueOn, getSample, nowLocalInput, todayTr } from '@/lib/samples';

import { TestForm } from './test-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.enterResults') };
}

async function TestContent({ searchParams }: { searchParams: Promise<{ sample?: string; age?: string }> }) {
  const [{ sample: sampleId, age: ageText }, { company, permissions }, t, locale] = await Promise.all([
    searchParams,
    requireActiveCompany(),
    getT(),
    getLocale(),
  ]);
  const age = Number(ageText);
  if (!uuidSchema.safeParse(sampleId).success || !Number.isInteger(age)) notFound();
  if (!permissions.has('lab.write')) return <Alert tone="info">{t('samples.labWriterRequired')}</Alert>;
  const [data, devices] = await Promise.all([
    getSample(company.company_id, sampleId!),
    listDeviceOptions(company.company_id, todayTr().today, ['compression_machine']),
  ]);
  if (!data) notFound();
  const waiting = data.specimens.filter((s) => s.planned_test_age_days === age && (s.status === 'curing' || s.status === 'ready'));

  return (
    <>
      <Link href={`/dashboard/samples/${data.sample.id}`} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-concrete-500 hover:text-graphite-900">
        <Icons.arrowRight width={16} height={16} className="rotate-180" /> {data.sample.sample_no}
      </Link>
      <PageHeader
        title={t('samples.testTitle', { no: data.sample.sample_no, age })}
        description={[
          data.sample.concrete_class,
          t('samples.dueOn', { date: formatDate(locale, `${dueOn(data.sample.sampled_at, age)}T12:00:00Z`, 'short') }),
          data.sample.site_name,
        ]
          .filter(Boolean)
          .join(' · ')}
      />
      {waiting.length === 0 ? (
        <Alert tone="info">{t('samples.nothingToTest')}</Alert>
      ) : (
        <TestForm sampleId={data.sample.id} age={age} specimens={waiting} now={nowLocalInput()} devices={devices} />
      )}
    </>
  );
}

export default function TestPage({ searchParams }: { searchParams: Promise<{ sample?: string; age?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <TestContent searchParams={searchParams} />
    </Suspense>
  );
}
