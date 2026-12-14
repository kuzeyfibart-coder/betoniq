import { formatDate, type MessageKey } from '@betoniq/shared';
import { uuidSchema } from '@betoniq/validation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { Alert, Badge, Card, CardHeader, PageHeader, PageSkeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { NC_STATUS_TONE, SEVERITY_TONE, getNonconformity, listMembers } from '@/lib/quality';
import { todayTr } from '@/lib/samples';

import { ActionStatusButtons, AddActionForm, NcStatusForm } from '../quality-forms';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('quality.title') };
}

const ACTION_TONE = { planned: 'neutral', in_progress: 'warning', completed: 'accent', verified: 'success', cancelled: 'neutral' } as const;

async function NcDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const [{ id }, sp, { company, permissions }, t, locale] = await Promise.all([params, searchParams, requireActiveCompany(), getT(), getLocale()]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const [data, members] = await Promise.all([getNonconformity(company.company_id, id), listMembers(company.company_id)]);
  if (!data) notFound();
  const { nc, actions, sampleNo } = data;
  const canWrite = permissions.has('quality.write');
  const nameOf = new Map(members.map((m) => [m.id, m.name]));
  const { today } = todayTr();

  return (
    <>
      <Link href="/dashboard/quality" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
        <Icons.arrowRight width={16} height={16} className="rotate-180" /> {t('quality.title')}
      </Link>
      {sp.created ? (
        <div className="mb-4">
          <Alert tone="success">{t('quality.created', { no: nc.nc_no })}</Alert>
        </div>
      ) : null}
      <PageHeader title={`${nc.nc_no} · ${nc.title}`} description={`${formatDate(locale, nc.detected_at, 'long')} · ${t(`quality.source.${nc.source_type}` as MessageKey)}`}>
        <div className="flex gap-2">
          {nc.conformity_group_key ? <Badge tone="accent">{t('quality.auto')}</Badge> : null}
          <Badge tone={SEVERITY_TONE[nc.severity]}>{t(`quality.severity.${nc.severity}` as MessageKey)}</Badge>
          <Badge tone={NC_STATUS_TONE[nc.status]}>{t(`quality.status.${nc.status}` as MessageKey)}</Badge>
        </div>
      </PageHeader>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title={t('quality.f.description')} />
            <p className="whitespace-pre-wrap text-sm text-ink">{nc.description || '—'}</p>
            {nc.sample_id ? (
              <p className="mt-3 text-sm">
                {t('quality.f.sample')}:{' '}
                <Link href={`/dashboard/samples/${nc.sample_id}`} className="font-semibold text-link hover:text-accent-400">
                  {sampleNo ?? nc.sample_id}
                </Link>
              </p>
            ) : null}
          </Card>

          <Card>
            <CardHeader title={t('quality.actionsTitle')} description={t('quality.actionsIntro')} />
            {actions.length === 0 ? <p className="mb-4 text-sm text-ink-soft">{t('quality.noActions')}</p> : null}
            <ul className="mb-6 divide-y divide-line">
              {actions.map((a) => {
                const late = a.due_on && a.due_on < today && (a.status === 'planned' || a.status === 'in_progress');
                return (
                  <li key={a.id} className="py-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink">{a.description}</p>
                        <p className="text-xs text-ink-soft">
                          {t(`quality.actionType.${a.action_type}` as MessageKey)}
                          {a.responsible_user_id ? ` · ${nameOf.get(a.responsible_user_id) ?? '—'}` : ''}
                          {a.due_on ? ` · ${t('quality.dueLine', { date: formatDate(locale, `${a.due_on}T12:00:00Z`, 'short') })}` : ''}
                          {late ? <span className="ml-1 font-semibold text-danger">{t('samples.late')}</span> : null}
                        </p>
                      </div>
                      <Badge tone={ACTION_TONE[a.status]}>{t(`quality.actionStatus.${a.status}` as MessageKey)}</Badge>
                    </div>
                    {canWrite ? (
                      <div className="mt-2">
                        <ActionStatusButtons id={a.id} status={a.status} />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {canWrite && nc.status !== 'closed' && nc.status !== 'cancelled' ? <AddActionForm ncId={nc.id} members={members} /> : null}
          </Card>
        </div>
        <Card>
          <CardHeader title={t('quality.statusTitle')} />
          {canWrite ? (
            <NcStatusForm id={nc.id} status={nc.status} rootCause={nc.root_cause} />
          ) : (
            <p className="whitespace-pre-wrap text-sm">{nc.root_cause || '—'}</p>
          )}
          {nc.closed_at ? <p className="mt-3 text-xs text-ink-soft">{t('quality.closedOn', { date: formatDate(locale, nc.closed_at, 'short') })}</p> : null}
        </Card>
      </div>
    </>
  );
}

export default function NcPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NcDetail {...props} />
    </Suspense>
  );
}
