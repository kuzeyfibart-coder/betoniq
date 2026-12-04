import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { EmptyState, SpecimensArt } from '@/components/illustrations';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { STATUS_TONE, countPendingSpecimens, countSamplesSince, listDueGroups, listSamples, todayTr } from '@/lib/samples';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.title') };
}


async function SamplesContent() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const { today } = todayTr();
  // Month start in Türkiye time (UTC+3) as an exact instant.
  const monthStart = new Date(Date.parse(`${today.slice(0, 7)}-01T00:00:00+03:00`)).toISOString();
  const [samples, curing, due, thisMonth] = await Promise.all([
    listSamples(company.company_id, 200),
    countPendingSpecimens(company.company_id),
    listDueGroups(company.company_id, today),
    countSamplesSince(company.company_id, monthStart),
  ]);
  if (!samples || curing === null || !due || thisMonth === null) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const dueToday = due.reduce((n, g) => n + g.specimen_count, 0);
  const canWrite = permissions.has('samples.write');

  return (
    <>
      <PageBand
        image="/img/kupler.jpg"
        imagePosition="object-[70%_60%]"
        title={t('samples.title')}
        description={t('samples.intro')}
        stats={[
          { label: t('samples.statMonth'), value: thisMonth },
          { label: t('samples.statCuring'), value: curing },
          { label: t('samples.statDue'), value: dueToday },
        ]}
        actions={
          canWrite ? (
            <Link href="/dashboard/samples/new" className="press inline-flex h-10 items-center gap-2 rounded-lg bg-accent-500 px-4 text-sm font-semibold text-graphite-950 hover:bg-accent-400">
              <Icons.plus width={18} height={18} /> {t('samples.newTitle')}
            </Link>
          ) : undefined
        }
      />
      <Card>
        <CardHeader title={t('samples.listTitle')} />
        {samples.length === 0 ? (
          <EmptyState art={<SpecimensArt />} title={t('samples.emptyTitle')} text={canWrite ? t('samples.emptyWriter') : t('samples.emptyReader')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-concrete-500">
                <tr className="border-b border-concrete-200">
                  <th className="py-2 pr-3 font-medium">{t('samples.f.sampleNo')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.sampledAt')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.concreteClass')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.site')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.truck')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.slump')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-100">
                {samples.map((s) => (
                  <tr key={s.id} className="hover:bg-concrete-50">
                    <td className="py-2.5 pr-3">
                      <Link href={`/dashboard/samples/${s.id}`} className="font-display font-bold text-accent-700 hover:text-accent-600">
                        {s.sample_no}
                      </Link>
                    </td>
                    <td className="tabular py-2.5 pr-3 text-graphite-700">{formatDate(locale, s.sampled_at, 'short')}</td>
                    <td className="py-2.5 pr-3 font-semibold text-graphite-900">{s.concrete_class ?? '—'}</td>
                    <td className="py-2.5 pr-3 text-graphite-700">
                      {[s.customer_name, s.site_name].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="tabular py-2.5 pr-3 text-graphite-700">
                      {s.truck_plate ?? '—'}
                      {s.truck_departure_time || s.truck_arrival_time ? (
                        <span className="block text-[11px] text-concrete-500">
                          {s.truck_departure_time?.slice(0, 5) ?? '—'} → {s.truck_arrival_time?.slice(0, 5) ?? '—'}
                        </span>
                      ) : null}
                    </td>
                    <td className="tabular py-2.5 pr-3 text-graphite-700">
                      {s.field_measurements.slump_mm != null ? `${s.field_measurements.slump_mm} mm` : '—'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={STATUS_TONE[s.status]}>{t(`samples.status.${s.status}` as MessageKey)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

export default function SamplesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <SamplesContent />
    </Suspense>
  );
}
