import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { listDeliveries, trTime } from '@/lib/production';
import { todayTr } from '@/lib/samples';


export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('production.deliveriesTitle') };
}

async function DeliveriesContent({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const [{ company }, t, locale, sp] = await Promise.all([requireActiveCompany(), getT(), getLocale(), searchParams]);
  const { today } = todayTr();
  const day = sp.day && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) ? sp.day : today;
  const from = new Date(Date.parse(`${day}T00:00:00+03:00`)).toISOString();
  const to = new Date(Date.parse(`${day}T00:00:00+03:00`) + 86_400_000).toISOString();
  const deliveries = await listDeliveries(company.company_id, from, to);
  if (!deliveries) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const total = deliveries.reduce((s, d) => s + (d.quantity_m3 ?? 0), 0);
  const sampled = deliveries.filter((d) => d.samples.length).length;
  const prev = new Date(Date.parse(`${day}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const next = new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const dayLabel = new Date(`${day}T12:00:00Z`).toLocaleDateString(locale === 'en' ? 'en-GB' : 'tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <PageBand
        image="/img/mikser-santiye.jpg"
        imagePosition="object-[center_45%]"
        title={t('production.deliveriesTitle')}
        description={t('production.deliveriesIntro')}
        stats={[
          { label: t('production.statDeliveries'), value: deliveries.length },
          { label: t('production.statVolume'), value: formatNumber(total, locale, 1), suffix: 'm³' },
          { label: t('production.statSampled'), value: sampled },
        ]}
      />
      <div>
        <Card>
          <CardHeader
            title={dayLabel}
            action={
              <span className="flex gap-1">
                <Link href={`/dashboard/deliveries?day=${prev}`} className="rounded-lg border border-concrete-300 px-2 py-1 text-xs font-semibold hover:bg-concrete-100">
                  ←
                </Link>
                {day !== today ? (
                  <Link href="/dashboard/deliveries" className="rounded-lg border border-concrete-300 px-2 py-1 text-xs font-semibold hover:bg-concrete-100">
                    {t('samples.today')}
                  </Link>
                ) : null}
                <Link href={`/dashboard/deliveries?day=${next}`} className="rounded-lg border border-concrete-300 px-2 py-1 text-xs font-semibold hover:bg-concrete-100">
                  →
                </Link>
              </span>
            }
          />
          {deliveries.length === 0 ? (
            <p className="text-sm text-concrete-500">{t('production.noDeliveries')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs text-concrete-500">
                  <tr className="border-b border-concrete-200">
                    <th className="py-2 pr-3 font-medium">{t('production.f.deliveryNo')}</th>
                    <th className="py-2 pr-3 font-medium">{t('samples.truck')}</th>
                    <th className="py-2 pr-3 font-medium">{t('samples.f.site')}</th>
                    <th className="py-2 pr-3 font-medium">{t('samples.f.concreteClass')}</th>
                    <th className="py-2 pr-3 font-medium">m³</th>
                    <th className="py-2 pr-3 font-medium">{t('production.sample')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-concrete-100">
                  {deliveries.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-3 font-semibold text-graphite-900">
                        {d.delivery_no}
                        {d.recipe ? <span className="block text-xs font-normal text-concrete-500">{d.recipe.code}</span> : null}
                      </td>
                      <td className="tabular py-2.5 pr-3 text-graphite-700">
                        {d.truck_plate ?? '—'}
                        <span className="block text-xs text-concrete-500">
                          {trTime(d.delivered_at)} → {trTime(d.arrived_at) ?? '—'}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-graphite-800">
                        {d.project?.name ?? '—'}
                        <span className="block text-xs text-concrete-500">{d.customer.name}</span>
                      </td>
                      <td className="py-2.5 pr-3 font-semibold">{[d.concrete_class, d.consistency_class].filter(Boolean).join(' ') || '—'}</td>
                      <td className="tabular py-2.5 pr-3">{d.quantity_m3 != null ? formatNumber(d.quantity_m3, locale, 1) : '—'}</td>
                      <td className="py-2.5 pr-3">
                        {d.samples.length ? (
                          d.samples.map((s) => (
                            <Link key={s.id} href={`/dashboard/samples/${s.id}`} className="block font-semibold text-accent-700 hover:text-accent-600">
                              {s.sample_no}
                            </Link>
                          ))
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

export default function DeliveriesPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <DeliveriesContent searchParams={searchParams} />
    </Suspense>
  );
}
