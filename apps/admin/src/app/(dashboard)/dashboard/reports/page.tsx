import { meanStrength } from '@betoniq/calculations';
import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { ExportCard } from '@/components/export-card';
import { Alert, Badge, Card, CardHeader, PageHeader, Skeleton } from '@/components/ui';
import { listTests } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { volumes } from '@/lib/conformity';
import { getLocale, getT } from '@/lib/i18n';
import { listNonconformities } from '@/lib/quality';
import { listForConformityAll, todayTr } from '@/lib/samples';

import { PrintButton } from '../samples/[id]/report/print-button';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('reports.title') };
}

function monthsBack(today: string, n: number): string[] {
  const [y, m] = today.split('-').map(Number) as [number, number];
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    return d.toISOString().slice(0, 7);
  });
}

async function ReportsContent({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [{ company, permissions }, t, locale, sp] = await Promise.all([requireActiveCompany(), getT(), getLocale(), searchParams]);
  const { today } = todayTr();
  const months = monthsBack(today, 12);
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : months[0]!;
  const [all, ncs, aggTests] = await Promise.all([
    listForConformityAll(company.company_id, 400),
    listNonconformities(company.company_id),
    listTests(company.company_id, { limit: 500 }),
  ]);
  if (!all || !ncs || !aggTests) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const samples = all.rows;

  const inMonth = (iso: string) => new Date(Date.parse(iso) + 3 * 3600_000).toISOString().slice(0, 7) === month;
  const monthSamples = samples.filter((s) => inMonth(s.sampled_at));
  const vols = volumes(monthSamples);
  const byClass = new Map<string, { count: number; results: number[]; ok: number; bad: number }>();
  for (const v of vols) {
    const row = byClass.get(v.concreteClass) ?? { count: 0, results: [], ok: 0, bad: 0 };
    row.count += v.samples.length;
    for (const s of v.samples) if (s.result28?.valid && s.result28.fci !== null) row.results.push(s.result28.fci);
    if (v.group?.conformity === 'conforming') row.ok += 1;
    if (v.group?.conformity === 'nonconforming') row.bad += 1;
    byClass.set(v.concreteClass, row);
  }
  const monthNcs = ncs.filter((n) => inMonth(n.detected_at));
  const monthAgg = aggTests.filter((a) => a.tested_at && inMonth(a.tested_at) && a.status !== 'invalidated');
  const aggBad = monthAgg.filter((a) => a.conformity === 'nonconforming').length;
  const monthLabel = new Date(`${month}-15T12:00:00Z`).toLocaleDateString(locale === 'en' ? 'en-US' : 'tr-TR', { month: 'long', year: 'numeric' });

  return (
    <>
      <div className="print:hidden">
        <PageHeader title={t('reports.title')} description={t('reports.intro')}>
          <PrintButton />
        </PageHeader>
        <div className="mb-6 flex flex-wrap gap-2">
          {months.map((m) => (
            <Link
              key={m}
              href={`/dashboard/reports?month=${m}`}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${m === month ? 'bg-graphite-900 text-white' : 'border border-concrete-300 bg-white text-graphite-700 hover:bg-concrete-100'}`}
            >
              {new Date(`${m}-15T12:00:00Z`).toLocaleDateString(locale === 'en' ? 'en-US' : 'tr-TR', { month: 'short', year: '2-digit' })}
            </Link>
          ))}
        </div>
      </div>

      {all.truncated ? <Alert tone="warning">{t('samples.truncated')}</Alert> : null}
      <h2 className="mb-4 text-xl font-bold text-graphite-900">{t('reports.periodTitle', { month: monthLabel })}</h2>

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        {(
          [
            ['reports.kpiSamples', monthSamples.length],
            ['reports.kpiVolumes', vols.length],
            ['reports.kpiNcs', monthNcs.length],
            ['reports.kpiAgg', monthAgg.length],
          ] as [MessageKey, number][]
        ).map(([k, v]) => (
          <Card key={k} className="p-4">
            <p className="text-xs text-concrete-500">{t(k)}</p>
            <p className="font-display tabular mt-1 text-3xl font-bold text-graphite-900">{v}</p>
          </Card>
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title={t('reports.strengthTitle')} description={t('reports.strengthIntro')} />
          {byClass.size === 0 ? (
            <p className="text-sm text-concrete-500">{t('reports.noData')}</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-concrete-500">
                <tr className="border-b border-concrete-200">
                  <th className="py-2 pr-3 font-medium">{t('samples.f.concreteClass')}</th>
                  <th className="py-2 pr-3 font-medium">{t('reports.samples')}</th>
                  <th className="py-2 pr-3 font-medium">{t('reports.results28')}</th>
                  <th className="py-2 pr-3 font-medium">{t('reports.mean28')}</th>
                  <th className="py-2 pr-3 font-medium">{t('reports.min28')}</th>
                  <th className="py-2 pr-3 font-medium">{t('reports.decisions')}</th>
                </tr>
              </thead>
              <tbody className="tabular divide-y divide-concrete-100">
                {[...byClass.entries()].map(([cls, r]) => (
                  <tr key={cls}>
                    <td className="py-2 pr-3 font-semibold">{cls}</td>
                    <td className="py-2 pr-3">{r.count}</td>
                    <td className="py-2 pr-3">{r.results.length}</td>
                    <td className="py-2 pr-3 font-semibold">{r.results.length ? formatNumber(meanStrength(r.results), locale, 1) : '—'}</td>
                    <td className="py-2 pr-3">{r.results.length ? formatNumber(Math.min(...r.results), locale, 1) : '—'}</td>
                    <td className="py-2 pr-3">
                      <span className="text-emerald-700">✓ {r.ok}</span> <span className="text-red-700">✗ {r.bad}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card>
          <CardHeader title={t('reports.ncTitle')} />
          {monthNcs.length === 0 ? (
            <p className="text-sm text-concrete-500">{t('reports.noNc')}</p>
          ) : (
            <ul className="divide-y divide-concrete-100 text-sm">
              {monthNcs.map((n) => (
                <li key={n.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/dashboard/quality/${n.id}`} className="font-semibold text-accent-700 hover:text-accent-600">
                    {n.nc_no}
                  </Link>
                  <span className="min-w-0 flex-1 truncate text-graphite-700">{n.title}</span>
                  <Badge tone={n.status === 'closed' ? 'success' : 'warning'}>{t(`quality.status.${n.status}` as MessageKey)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title={t('reports.aggTitle')} />
          <p className="text-sm text-graphite-700">{t('reports.aggLine', { total: monthAgg.length, bad: aggBad })}</p>
        </Card>

        <Card className="print:hidden">
          <CardHeader title={t('reports.sampleReportsTitle')} description={t('reports.sampleReportsIntro')} />
          {monthSamples.length === 0 ? (
            <p className="text-sm text-concrete-500">{t('reports.noData')}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {monthSamples.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/dashboard/samples/${s.id}/report`}
                    className="inline-flex rounded-lg border border-concrete-300 px-2.5 py-1 text-xs font-semibold text-graphite-800 hover:bg-concrete-100"
                  >
                    {s.sample_no}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <div className="mt-6">
        <ExportCard permissions={permissions} />
      </div>
      <p className="mt-6 text-xs text-concrete-500">{t('reports.footer', { date: formatDate(locale, new Date().toISOString(), 'short') })}</p>
    </>
  );
}

export default function ReportsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}
