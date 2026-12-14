import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Alert, Badge, Card, CardHeader, PageBand, PageSkeleton } from '@/components/ui';
import { listPlantOptions } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { NC_STATUS_TONE, SEVERITY_TONE, listNonconformities } from '@/lib/quality';
import { listSamples, todayTr } from '@/lib/samples';

import { NewNcForm } from './quality-forms';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('quality.title') };
}

async function QualityContent({ searchParams }: { searchParams: Promise<{ sample?: string; title?: string }> }) {
  const [{ company, permissions }, t, locale, sp] = await Promise.all([requireActiveCompany(), getT(), getLocale(), searchParams]);
  const [ncs, plants, samples] = await Promise.all([
    listNonconformities(company.company_id),
    listPlantOptions(company.company_id),
    listSamples(company.company_id, 200),
  ]);
  if (!ncs || !samples) return <Alert tone="error">{t('quality.loadError')}</Alert>;
  const { today } = todayTr();
  const open = ncs.filter((n) => n.status !== 'closed' && n.status !== 'cancelled');
  const overdueActions = ncs.flatMap((n) => n.corrective_actions).filter((a) => a.due_on && a.due_on < today && (a.status === 'planned' || a.status === 'in_progress')).length;
  const canWrite = permissions.has('quality.write');

  return (
    <>
      <PageBand
        image="/img/kalite-iskelet.webp"
        imagePosition="object-[center_35%]"
        title={t('quality.title')}
        description={t('quality.intro')}
        stats={[
          { label: t('quality.statOpen'), value: open.length },
          { label: t('quality.statOverdue'), value: overdueActions },
          { label: t('quality.statClosed'), value: ncs.length - open.length },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t('quality.listTitle')} />
          {ncs.length === 0 ? (
            <p className="text-sm text-ink-soft">{t('quality.empty')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {ncs.map((n) => {
                const done = n.corrective_actions.filter((a) => a.status === 'completed' || a.status === 'verified').length;
                return (
                  <li key={n.id}>
                    <Link href={`/dashboard/quality/${n.id}`} className="-mx-2 flex flex-wrap items-center gap-3 rounded-xl px-2 py-3 hover:bg-surface-hover">
                      <span className="font-display w-36 shrink-0 font-bold text-link">{n.nc_no}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-ink">{n.title}</span>
                        <span className="block text-xs text-ink-soft">
                          {formatDate(locale, n.detected_at, 'short')} · {t(`quality.source.${n.source_type}` as MessageKey)} ·{' '}
                          {t('quality.actionsProgress', { done, total: n.corrective_actions.length })}
                        </span>
                      </span>
                      {n.conformity_group_key ? <Badge tone="accent">{t('quality.auto')}</Badge> : null}
                      <Badge tone={SEVERITY_TONE[n.severity]}>{t(`quality.severity.${n.severity}` as MessageKey)}</Badge>
                      <Badge tone={NC_STATUS_TONE[n.status]}>{t(`quality.status.${n.status}` as MessageKey)}</Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card className="xl:sticky xl:top-24">
          <CardHeader title={t('quality.newTitle')} description={t('quality.newIntro')} />
          {canWrite ? (
            <NewNcForm
              plants={plants}
              samples={samples.map((s) => ({ id: s.id, label: [s.sample_no, s.concrete_class, s.site_name].filter(Boolean).join(' · ') }))}
              defaults={{ sampleId: sp.sample ?? '', title: sp.title ?? '', source: sp.sample ? 'test_result' : 'other' }}
            />
          ) : (
            <Alert tone="info">{t('quality.writerRequired')}</Alert>
          )}
        </Card>
      </div>
    </>
  );
}

export default function QualityPage({ searchParams }: { searchParams: Promise<{ sample?: string; title?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <QualityContent searchParams={searchParams} />
    </Suspense>
  );
}
