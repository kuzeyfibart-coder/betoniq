import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { Alert, PageHeader, Skeleton } from '@/components/ui';
import { listPlantOptions } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { listDeliveries, trTime } from '@/lib/production';
import { nowLocalInput, todayTr } from '@/lib/samples';

import { SampleForm } from './sample-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.newTitle') };
}

async function NewSampleContent({ searchParams }: { searchParams: Promise<{ delivery?: string }> }) {
  const [{ company, permissions }, t, sp] = await Promise.all([requireActiveCompany(), getT(), searchParams]);
  if (!permissions.has('samples.write')) return <Alert tone="info">{t('samples.writerRequired')}</Alert>;
  const { now: nowMs } = todayTr();
  const since = new Date(nowMs - 2 * 86_400_000).toISOString();
  const until = new Date(nowMs + 86_400_000).toISOString();
  const [plants, deliveries] = await Promise.all([listPlantOptions(company.company_id), listDeliveries(company.company_id, since, until)]);
  const deliveryOptions = (deliveries ?? []).map((d) => ({
    id: d.id,
    label: `${d.delivery_no} · ${trTime(d.delivered_at)} · ${d.truck_plate ?? '—'} · ${[d.concrete_class, d.consistency_class].filter(Boolean).join(' ')} · ${d.project?.name ?? d.customer.name}`,
    sampled: d.samples.length > 0,
  }));
  return (
    <>
      <Link href="/dashboard/samples" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-concrete-500 hover:text-graphite-900">
        <Icons.arrowRight width={16} height={16} className="rotate-180" /> {t('samples.title')}
      </Link>
      <PageHeader title={t('samples.newTitle')} description={t('samples.newIntro')} />
      <SampleForm plants={plants} now={nowLocalInput()} defaultPlant={plants[0]?.id ?? ''} deliveries={deliveryOptions} defaultDelivery={deliveryOptions.some((d) => d.id === sp.delivery) ? sp.delivery! : ''} />
    </>
  );
}

export default function NewSamplePage({ searchParams }: { searchParams: Promise<{ delivery?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <NewSampleContent searchParams={searchParams} />
    </Suspense>
  );
}
