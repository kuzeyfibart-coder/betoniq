import { meanStrength } from '@betoniq/calculations';
import { formatDate } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { StrengthChart, type StrengthDot } from '@/components/strength-chart';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { learnRatios, predictions, strengthPoints } from '@/lib/insights';
import { listForConformity } from '@/lib/samples';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('strength.title') };
}

function sd(values: number[]): number | null {
  if (values.length < 2) return null;
  const m = values.reduce((s, x) => s + x, 0) / values.length;
  return Math.sqrt(values.reduce((s, x) => s + (x - m) ** 2, 0) / (values.length - 1));
}

async function StrengthContent({ searchParams }: { searchParams: Promise<{ cls?: string }> }) {
  const [{ company }, t, locale, sp] = await Promise.all([requireActiveCompany(), getT(), getLocale(), searchParams]);
  const samples = await listForConformity(company.company_id, 365);
  if (!samples) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const points = strengthPoints(samples);
  const classes = [...new Set(points.map((p) => p.concreteClass))].sort((a, b) => Number(a.slice(1).split('/')[0]) - Number(b.slice(1).split('/')[0]));
  const cls = sp.cls && classes.includes(sp.cls) ? sp.cls : (classes[0] ?? null);
  const { company: companyRatio, byClass } = learnRatios(points);
  const preds = predictions(points);
  const mine = points.filter((p) => p.concreteClass === cls);
  const fck = mine[0]?.fck ?? null;
  const valid28 = mine.filter((p) => p.valid28 && p.r28 !== null).map((p) => p.r28!);
  const last15 = valid28.slice(-15);
  const ratio = cls ? (byClass.get(cls) ?? companyRatio) : companyRatio;

  const dots: StrengthDot[] = [
    ...mine.filter((p) => p.r28 !== null).map((p) => ({
      id: p.id,
      day: p.day,
      value: p.r28!,
      kind: 'r28' as const,
      bad: !p.valid28 || (fck !== null && p.r28! < fck),
      label: `${p.no} · 28 g: ${formatNumber(p.r28!, locale, 1)} MPa`,
    })),
    ...mine.filter((p) => p.r7 !== null).map((p) => ({ id: p.id, day: p.day, value: p.r7!, kind: 'r7' as const, label: `${p.no} · 7 g: ${formatNumber(p.r7!, locale, 1)} MPa` })),
    ...preds
      .filter((p) => p.concreteClass === cls)
      .map((p) => ({
        id: p.id,
        day: p.day,
        value: p.prediction.predicted,
        kind: 'pred' as const,
        bad: p.prediction.risk === 'high',
        label: `${p.no} · ${t('strength.predicted')}: ${formatNumber(p.prediction.predicted, locale, 1)} MPa`,
      })),
  ];

  return (
    <>
      <PageBand image="/img/kupler.jpg" imagePosition="object-[70%_60%]" title={t('strength.title')} description={t('strength.intro')} />

      {classes.length === 0 ? (
        <Card>
          <p className="text-sm text-concrete-500">{t('strength.empty')}</p>
        </Card>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap gap-2">
            {classes.map((c) => (
              <Link
                key={c}
                href={`/dashboard/strength?cls=${encodeURIComponent(c)}`}
                className={`rounded-full px-3 py-1 text-sm font-semibold ${c === cls ? 'bg-graphite-900 text-white' : 'border border-concrete-300 bg-white text-graphite-700 hover:bg-concrete-100'}`}
              >
                {c}
              </Link>
            ))}
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader title={t('strength.chartTitle', { cls: cls ?? '' })} description={t('strength.chartIntro')} />
              {dots.length === 0 ? <p className="text-sm text-concrete-500">{t('strength.empty')}</p> : null}
              <StrengthChart
                dots={dots}
                fck={fck}
                locale={locale}
                title={t('strength.chartTitle', { cls: cls ?? '' })}
                legend={{ r28: t('strength.legend28'), r7: t('strength.legend7'), pred: t('strength.legendPred'), fck: t('strength.legendFck', { fck: fck ?? '—' }) }}
              />
            </Card>
            <Card>
              <CardHeader title={t('strength.statsTitle')} />
              <dl className="space-y-3 text-sm">
                {(
                  [
                    [t('strength.n28'), String(valid28.length)],
                    [t('strength.mean28'), valid28.length ? `${formatNumber(meanStrength(valid28), locale, 1)} MPa` : '—'],
                    [t('strength.min28'), valid28.length ? `${formatNumber(Math.min(...valid28), locale, 1)} MPa` : '—'],
                    [t('strength.sd15'), sd(last15) !== null ? `${formatNumber(sd(last15)!, locale, 2)} MPa (n=${last15.length})` : '—'],
                    [
                      t('strength.ratio'),
                      ratio ? `${formatNumber(ratio.mean * 100, locale, 0)} % (n=${ratio.n}${cls && byClass.has(cls) ? '' : `, ${t('strength.companyWide')}`})` : t('strength.notEnough'),
                    ],
                  ] as [string, string][]
                ).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-concrete-100 pb-2 last:border-0">
                    <dt className="text-concrete-500">{k}</dt>
                    <dd className="text-right font-semibold text-graphite-900">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-xs text-concrete-500">{t('strength.statsNote')}</p>
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader title={t('strength.predTitle')} description={t('strength.predIntro')} />
            {preds.length === 0 ? (
              <p className="text-sm text-concrete-500">{companyRatio ? t('strength.noPred') : t('strength.notEnoughLong')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="text-left text-xs text-concrete-500">
                    <tr className="border-b border-concrete-200">
                      <th className="py-2 pr-3 font-medium">{t('samples.f.sampleNo')}</th>
                      <th className="py-2 pr-3 font-medium">{t('samples.f.sampledAt')}</th>
                      <th className="py-2 pr-3 font-medium">{t('samples.f.concreteClass')}</th>
                      <th className="py-2 pr-3 font-medium">{t('strength.r7')}</th>
                      <th className="py-2 pr-3 font-medium">{t('strength.predicted')}</th>
                      <th className="py-2 pr-3 font-medium">{t('strength.cautious')}</th>
                      <th className="py-2 pr-3 font-medium">{t('strength.risk')}</th>
                    </tr>
                  </thead>
                  <tbody className="tabular divide-y divide-concrete-100">
                    {preds.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 pr-3">
                          <Link href={`/dashboard/samples/${p.id}`} className="font-semibold text-accent-700 hover:text-accent-600">
                            {p.no}
                          </Link>
                        </td>
                        <td className="py-2 pr-3">{formatDate(locale, `${p.day}T12:00:00Z`, 'short')}</td>
                        <td className="py-2 pr-3">{p.concreteClass}</td>
                        <td className="py-2 pr-3">{formatNumber(p.r7 ?? 0, locale, 1)}</td>
                        <td className="py-2 pr-3 font-semibold">{formatNumber(p.prediction.predicted, locale, 1)}</td>
                        <td className="py-2 pr-3">{formatNumber(p.prediction.low, locale, 1)}</td>
                        <td className="py-2 pr-3">
                          <Badge tone={p.prediction.risk === 'high' ? 'danger' : p.prediction.risk === 'watch' ? 'warning' : 'success'}>
                            {t(`strength.riskLevel.${p.prediction.risk}`)}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-xs text-concrete-500">{t('strength.predNote')}</p>
          </Card>
        </>
      )}
    </>
  );
}

export default function StrengthPage({ searchParams }: { searchParams: Promise<{ cls?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <StrengthContent searchParams={searchParams} />
    </Suspense>
  );
}
