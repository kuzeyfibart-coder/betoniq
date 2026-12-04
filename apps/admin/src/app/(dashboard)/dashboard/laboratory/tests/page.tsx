import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons, type IconName } from '@/components/icons';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { listTests, toClientTest, type TestCode } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';

import { TestList } from '../../aggregate/test-list';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('labTests.metaTitle') };
}

const KINDS: { code: TestCode; href: string; icon: IconName; title: MessageKey; text: MessageKey }[] = [
  { code: 'AGG_SIEVE', href: '/dashboard/aggregate/sieve', icon: 'sieve', title: 'labTests.kind.sieve.title', text: 'labTests.kind.sieve.text' },
  { code: 'AGG_METHYLENE_BLUE', href: '/dashboard/aggregate/methylene-blue', icon: 'drop', title: 'labTests.kind.mb.title', text: 'labTests.kind.mb.text' },
  { code: 'AGG_WATER_ABSORPTION', href: '/dashboard/laboratory/tests/water-absorption', icon: 'aggregate', title: 'labTests.kind.waterAbsorption.title', text: 'labTests.kind.waterAbsorption.text' },
  { code: 'AGG_MOISTURE', href: '/dashboard/laboratory/tests/moisture', icon: 'drop', title: 'labTests.kind.moisture.title', text: 'labTests.kind.moisture.text' },
  { code: 'AGG_BULK_DENSITY', href: '/dashboard/laboratory/tests/bulk-density', icon: 'aggregate', title: 'labTests.kind.bulkDensity.title', text: 'labTests.kind.bulkDensity.text' },
];

async function TestsContent() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const tests = await listTests(company.company_id, { limit: 40 });
  if (!tests) return <Alert tone="error">{t('aggregate.loadError')}</Alert>;
  const canWrite = permissions.has('aggregate.write');
  const last = (code: TestCode) => tests.find((x) => x.code === code && x.status !== 'invalidated')?.tested_at ?? null;

  return (
    <>
      <PageBand image="/img/lab-sicaklik.jpg" title={t('labTests.title')} description={t('labTests.intro')} />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {KINDS.map((k) => {
          const Icon = Icons[k.icon];
          const date = last(k.code);
          return (
            <Link key={k.code} href={k.href} className="lift flex gap-4 rounded-2xl border border-concrete-200 bg-white p-5 hover:border-accent-400">
              <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-graphite-900 text-accent-400">
                <Icon />
              </span>
              <span className="min-w-0">
                <span className="block font-display font-bold text-graphite-900">{t(k.title)}</span>
                <span className="mt-0.5 block text-sm text-concrete-500">{t(k.text)}</span>
                <span className="mt-2 block text-xs text-concrete-400">{date ? formatDate(locale, date, 'short') : '—'}</span>
              </span>
            </Link>
          );
        })}
      </div>
      <Card>
        <CardHeader title={t('labTests.recent')} />
        {tests.length === 0 ? <p className="text-sm text-concrete-500">{t('labTests.recentEmpty')}</p> : <TestList tests={tests.map(toClientTest)} canWrite={canWrite} />}
      </Card>
    </>
  );
}

export default function TestsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <TestsContent />
    </Suspense>
  );
}
