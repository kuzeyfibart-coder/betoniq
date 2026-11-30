import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { listEbisRecords } from '@/lib/quality';
import { listSamples, todayTr } from '@/lib/samples';

import { EbisForm } from './ebis-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('ebis.title') };
}

const TONE = { recorded: 'success', pending: 'warning', rejected: 'danger', cancelled: 'neutral' } as const;

async function EbisContent({ searchParams }: { searchParams: Promise<{ sample?: string }> }) {
  const [{ company, permissions }, t, locale, sp] = await Promise.all([requireActiveCompany(), getT(), getLocale(), searchParams]);
  const [records, samples] = await Promise.all([listEbisRecords(company.company_id), listSamples(company.company_id, 200)]);
  if (!records || !samples) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const recordedSamples = new Set(records.filter((r) => r.status === 'recorded' && r.transaction_type === 'sample_registration').map((r) => r.sample_id));
  const missing = samples.filter((s) => !recordedSamples.has(s.id));

  return (
    <>
      <PageBand
        image="/img/dokum-donati.webp"
        title={t('ebis.title')}
        description={t('ebis.intro')}
        stats={[
          { label: t('ebis.statRecords'), value: records.length },
          { label: t('ebis.statMissing'), value: missing.length },
        ]}
      />
      <div className="mb-6">
        <Alert tone="info">{t('ebis.disclaimer')}</Alert>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {missing.length ? (
            <Card>
              <CardHeader title={t('ebis.missingTitle')} description={t('ebis.missingIntro')} />
              <ul className="flex flex-wrap gap-2">
                {missing.slice(0, 40).map((s) => (
                  <li key={s.id}>
                    <Link href={`/dashboard/ebis?sample=${s.id}`} className="inline-flex rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100">
                      {s.sample_no}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          <Card>
            <CardHeader title={t('ebis.listTitle')} />
            {records.length === 0 ? (
              <p className="text-sm text-concrete-500">{t('ebis.empty')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="text-left text-xs text-concrete-500">
                    <tr className="border-b border-concrete-200">
                      <th className="py-2 pr-3 font-medium">{t('ebis.f.date')}</th>
                      <th className="py-2 pr-3 font-medium">{t('quality.f.sample')}</th>
                      <th className="py-2 pr-3 font-medium">{t('ebis.f.reference')}</th>
                      <th className="py-2 pr-3 font-medium">{t('ebis.f.type')}</th>
                      <th className="py-2 pr-3 font-medium">{t('quality.f.status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-concrete-100">
                    {records.map((r) => (
                      <tr key={r.id}>
                        <td className="tabular py-2.5 pr-3 text-graphite-700">{formatDate(locale, `${r.transaction_date}T12:00:00Z`, 'short')}</td>
                        <td className="py-2.5 pr-3">
                          <Link href={`/dashboard/samples/${r.sample_id}`} className="font-semibold text-accent-700 hover:text-accent-600">
                            {r.sample.sample_no}
                          </Link>
                          <span className="block text-xs text-concrete-500">{[r.sample.concrete_class, r.sample.site_name].filter(Boolean).join(' · ')}</span>
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-graphite-900">{r.ebis_reference}</td>
                        <td className="py-2.5 pr-3 text-graphite-700">{t(`ebis.type.${r.transaction_type}` as MessageKey)}</td>
                        <td className="py-2.5 pr-3">
                          <Badge tone={TONE[r.status]}>{t(`ebis.status.${r.status}` as MessageKey)}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
        <Card className="xl:sticky xl:top-24">
          <CardHeader title={t('ebis.newTitle')} />
          {permissions.has('ebis.write') ? (
            <EbisForm
              samples={samples.map((s) => ({ id: s.id, label: [s.sample_no, s.concrete_class, s.site_name].filter(Boolean).join(' · ') }))}
              today={todayTr().today}
              defaultSample={sp.sample ?? ''}
            />
          ) : (
            <Alert tone="info">{t('ebis.writerRequired')}</Alert>
          )}
        </Card>
      </div>
    </>
  );
}

export default function EbisPage({ searchParams }: { searchParams: Promise<{ sample?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <EbisContent searchParams={searchParams} />
    </Suspense>
  );
}
