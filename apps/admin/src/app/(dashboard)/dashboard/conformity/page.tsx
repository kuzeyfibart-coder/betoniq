import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { ExportCard } from '@/components/export-card';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { volumes } from '@/lib/conformity';
import { decisionChanged, listSavedDecisions } from '@/lib/conformity-store';
import { getLocale, getT } from '@/lib/i18n';
import { listForConformityAll } from '@/lib/samples';

import { DecisionCell } from './decision-cell';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('conformity.title') };
}

async function ConformityContent() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const [all, savedMap] = await Promise.all([listForConformityAll(company.company_id), listSavedDecisions(company.company_id)]);
  if (!all || !savedMap) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const canDecide = permissions.has('lab.approve');
  const list = volumes(all.rows);
  const decided = list.filter((v) => v.group && v.group.conformity !== 'no_data');
  const bad = decided.filter((v) => v.group!.conformity === 'nonconforming').length;

  return (
    <>
      <PageBand
        image="/img/mikser-oluk.jpg"
        imagePosition="object-[35%_center]"
        title={t('conformity.title')}
        description={t('conformity.intro')}
        stats={[
          { label: t('conformity.statDecided'), value: decided.length },
          { label: t('conformity.statBad'), value: bad },
          { label: t('conformity.statWaiting'), value: list.length - decided.length },
        ]}
      />
      {all.truncated ? <Alert tone="warning">{t('samples.truncated')}</Alert> : null}
      <Card>
        <CardHeader title={t('conformity.listTitle')} description={t('conformity.listIntro')} />
        {list.length === 0 ? (
          <p className="text-sm text-concrete-500">{t('conformity.empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="text-left text-xs text-concrete-500">
                <tr className="border-b border-concrete-200">
                  <th className="py-2 pr-3 font-medium">{t('conformity.day')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.site')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.concreteClass')}</th>
                  <th className="py-2 pr-3 font-medium">{t('conformity.samples')}</th>
                  <th className="py-2 pr-3 font-medium">{t('conformity.n')}</th>
                  <th className="py-2 pr-3 font-medium">{t('conformity.fcm')}</th>
                  <th className="py-2 pr-3 font-medium">{t('conformity.lowest')}</th>
                  <th className="py-2 pr-3 font-medium">{t('conformity.decision')}</th>
                  <th className="py-2 pr-3 font-medium">{t('conformityRecord.column')}</th>
                </tr>
              </thead>
              <tbody className="tabular divide-y divide-concrete-100">
                {list.map((v) => {
                  const g = v.group;
                  const waiting = v.samples.filter((s) => s.waiting).length;
                  return (
                    <tr key={v.key} className="align-top">
                      <td className="py-2.5 pr-3 text-graphite-700">{formatDate(locale, `${v.day}T12:00:00Z`, 'short')}</td>
                      <td className="py-2.5 pr-3 text-graphite-900">
                        {v.site ?? '—'}
                        {v.customer ? <span className="block text-xs text-concrete-500">{v.customer}</span> : null}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-graphite-900">
                        {v.concreteClass}
                        {v.fck !== null ? <span className="block text-xs font-normal text-concrete-500">fck {v.fck} MPa</span> : null}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="flex flex-col gap-0.5">
                          {v.samples.map((s) => (
                            <Link key={s.id} href={`/dashboard/samples/${s.id}`} className="text-accent-700 hover:text-accent-600">
                              {s.no}
                              {s.result28?.fci != null ? (
                                <span className={s.result28.valid ? 'text-graphite-700' : 'text-red-600'}>
                                  {' '}
                                  · {formatNumber(s.result28.fci, locale, 1)}
                                  {s.result28.valid ? '' : ` (${t('samples.invalidShort')})`}
                                </span>
                              ) : null}
                            </Link>
                          ))}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">{g?.n ?? 0}</td>
                      <td className="py-2.5 pr-3 font-semibold">
                        {g?.fcm != null ? formatNumber(g.fcm, locale, 1) : '—'}
                        {g?.meanCriterion ? (
                          <span className={`block text-xs ${g.meanCriterion.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                            ≥ {formatNumber(g.meanCriterion.required, locale, 1)}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-3">
                        {g?.minCriterion ? formatNumber(g.minCriterion.lowest, locale, 1) : '—'}
                        {g?.minCriterion ? (
                          <span className={`block text-xs ${g.minCriterion.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                            ≥ {formatNumber(g.minCriterion.required, locale, 1)}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-3">
                        {g && g.conformity !== 'no_data' ? (
                          <Badge tone={g.conformity === 'conforming' ? 'success' : 'danger'}>{t(`samples.conf.${g.conformity}` as MessageKey)}</Badge>
                        ) : (
                          <Badge tone="neutral">{t('samples.conf.no_data')}</Badge>
                        )}
                        {waiting > 0 && g && g.conformity !== 'no_data' ? (
                          <span className="mt-1 block text-[11px] text-amber-700">{t('conformity.morePending', { count: waiting })}</span>
                        ) : null}
                      </td>
                      <td className="min-w-[180px] py-2.5 pr-3">
                        {(() => {
                          const s = savedMap.get(v.key);
                          return (
                            <DecisionCell
                              groupKey={v.key}
                              canDecide={canDecide}
                              ready={Boolean(g && g.conformity !== 'no_data')}
                              saved={s ? { decision: s.decision, evaluated_at: s.evaluated_at, note: s.note, changed: decisionChanged(s, g) } : null}
                            />
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-xs text-concrete-500">{t('samples.volumeNote')}</p>
        {canDecide ? <p className="mt-1 text-xs text-concrete-500">{t('conformityRecord.hint')}</p> : null}
      </Card>
      <div className="mt-6">
        <ExportCard permissions={permissions} defaultDataset="conformity" />
      </div>
    </>
  );
}

export default function ConformityPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <ConformityContent />
    </Suspense>
  );
}
