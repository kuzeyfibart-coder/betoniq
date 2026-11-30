import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { Alert, PageHeader, Skeleton } from '@/components/ui';
import { listPlantOptions } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { nowLocalInput } from '@/lib/samples';

import { SampleForm } from './sample-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.newTitle') };
}

async function NewSampleContent() {
  const [{ company, permissions }, t] = await Promise.all([requireActiveCompany(), getT()]);
  if (!permissions.has('samples.write')) return <Alert tone="info">{t('samples.writerRequired')}</Alert>;
  const plants = await listPlantOptions(company.company_id);
  return (
    <>
      <Link href="/dashboard/samples" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-concrete-500 hover:text-graphite-900">
        <Icons.arrowRight width={16} height={16} className="rotate-180" /> {t('samples.title')}
      </Link>
      <PageHeader title={t('samples.newTitle')} description={t('samples.newIntro')} />
      <SampleForm plants={plants} now={nowLocalInput()} defaultPlant={plants[0]?.id ?? ''} />
    </>
  );
}

export default function NewSamplePage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <NewSampleContent />
    </Suspense>
  );
}
