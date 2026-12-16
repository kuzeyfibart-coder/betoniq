import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { EmptyState, SpecimensArt } from '@/components/illustrations';
import { Alert, Badge, Card, CardHeader, PageBand, PageSkeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { matchesQuery } from '@/lib/search';
import { getLocale, getT } from '@/lib/i18n';
import { STATUS_TONE, countPendingSpecimens, countSamplesSince, listDueGroups, listSamples, todayTr } from '@/lib/samples';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.title') };
}


const SHOWN = 200;

async function SamplesContent({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [{ company, permissions }, t, locale, sp] = await Promise.all([requireActiveCompany(), getT(), getLocale(), searchParams]);
  const query = (typeof sp.q === 'string' ? sp.q : '').trim().slice(0, 80);
  const { today } = todayTr();
  // Month start in Türkiye time (UTC+3) as an exact instant.
  const monthStart = new Date(Date.parse(`${today.slice(0, 7)}-01T00:00:00+03:00`)).toISOString();
  const [loaded, curing, due, thisMonth] = await Promise.all([
    // While searching, look through more samples than the list normally shows.
    listSamples(company.company_id, query ? 2000 : SHOWN),
    countPendingSpecimens(company.company_id),
    listDueGroups(company.company_id, today),
    countSamplesSince(company.company_id, monthStart),
  ]);
  if (!loaded || curing === null || !due || thisMonth === null) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const samples = query
    ? loaded
        .filter((s) => matchesQuery([s.sample_no, s.customer_name, s.site_name, s.concrete_class, s.truck_plate].filter(Boolean).join(' '), query))
        .slice(0, SHOWN)
    : loaded;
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
            <Link href="/dashboard/samples/new" className="press inline-flex h-10 items-center gap-2 rounded-lg bg-accent-500 px-4 text-sm font-semibold text-page hover:bg-accent-400">
              <Icons.plus width={18} height={18} /> {t('samples.newTitle')}
            </Link>
          ) : undefined
        }
      />
      <Card>
        <CardHeader title={t('samples.listTitle')} />
        {loaded.length > 0 ? (
          <form action="/dashboard/samples" method="get" role="search" className="mb-4 flex flex-wrap items-center gap-2">
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder={t('samples.searchPlaceholder')}
              aria-label={t('samples.searchPlaceholder')}
              autoComplete="off"
              maxLength={80}
              className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent-500 focus:outline-none"
            />
            <button type="submit" className="press h-10 rounded-lg bg-accent-500 px-4 text-sm font-semibold text-page hover:bg-accent-400">
              {t('samples.searchButton')}
            </button>
            {query ? (
              <Link href="/dashboard/samples" className="inline-flex h-10 items-center px-2 text-sm font-semibold text-link hover:text-accent-400">
                {t('samples.searchClear')}
              </Link>
            ) : null}
          </form>
        ) : null}
        {query ? <p className="mb-3 text-xs text-ink-soft">{t('samples.searchResult', { q: query, count: samples.length })}</p> : null}
        {samples.length === 0 && query ? (
          <p className="text-sm text-ink-soft">{t('samples.searchNone')}</p>
        ) : samples.length === 0 ? (
          <EmptyState art={<SpecimensArt />} title={t('samples.emptyTitle')} text={canWrite ? t('samples.emptyWriter') : t('samples.emptyReader')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-ink-soft">
                <tr className="border-b border-line">
                  <th className="py-2 pr-3 font-medium">{t('samples.f.sampleNo')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.sampledAt')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.concreteClass')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.site')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.truck')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.slump')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {samples.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 pr-3">
                      <Link href={`/dashboard/samples/${s.id}`} className="font-display font-bold text-link hover:text-accent-400">
                        {s.sample_no}
                      </Link>
                    </td>
                    <td className="tabular py-2.5 pr-3 text-ink-soft">{formatDate(locale, s.sampled_at, 'short')}</td>
                    <td className="py-2.5 pr-3 font-semibold text-ink">{s.concrete_class ?? '—'}</td>
                    <td className="py-2.5 pr-3 text-ink-soft">
                      {[s.customer_name, s.site_name].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="tabular py-2.5 pr-3 text-ink-soft">
                      {s.truck_plate ?? '—'}
                      {s.truck_departure_time || s.truck_arrival_time ? (
                        <span className="block text-[11px] text-ink-soft">
                          {s.truck_departure_time?.slice(0, 5) ?? '—'} → {s.truck_arrival_time?.slice(0, 5) ?? '—'}
                        </span>
                      ) : null}
                    </td>
                    <td className="tabular py-2.5 pr-3 text-ink-soft">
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

export default function SamplesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SamplesContent searchParams={searchParams} />
    </Suspense>
  );
}
