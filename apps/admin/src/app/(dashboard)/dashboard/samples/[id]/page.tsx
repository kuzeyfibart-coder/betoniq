import { checkConsistency, checkMouldTime, consistencyMeasured, evaluateGroup, mouldDuration, fckFor, travelMinutes, type SetResult } from '@betoniq/calculations';
import { formatDate, type MessageKey } from '@betoniq/shared';
import { uuidSchema } from '@betoniq/validation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { Icons } from '@/components/icons';
import { Alert, Badge, Card, CardHeader, cx, PageBand, PageSkeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { setResults } from '@/lib/conformity';
import { getLocale, getT } from '@/lib/i18n';
import { STATUS_TONE, dueOn, getMaxTruckMinutes, getSample, listSameVolume, todayTr } from '@/lib/samples';

import { ApproveButton } from './approve-button';
import { ExcludeButton } from './exclude-button';
import { DeleteSampleForm } from './delete-form';
import { MouldForm } from './mould-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.detailTitle') };
}

async function SampleDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; tested?: string }> }) {
  const [{ id }, sp, { company, permissions }, t, locale] = await Promise.all([params, searchParams, requireActiveCompany(), getT(), getLocale()]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const data = await getSample(company.company_id, id);
  if (!data) notFound();
  const { sample, specimens, sessions } = data;
  const [maxTruck, sameVolume] = await Promise.all([getMaxTruckMinutes(company.company_id), listSameVolume(company.company_id, sample)]);
  const { today } = todayTr();
  const fm = sample.field_measurements;
  const ages = [...new Set(specimens.map((s) => s.planned_test_age_days).filter((a): a is number => a !== null))].sort((a, b) => a - b);
  const resultBySpecimen = new Map(sessions.flatMap((s) => s.results.map((r) => [r.sample_specimen_id, { r, s }] as const)));
  const canTest = permissions.has('lab.write');
  const canApprove = permissions.has('lab.approve');

  const consistencyValue = consistencyMeasured(fm, sample.consistency_class);
  const slump = checkConsistency(consistencyValue, sample.consistency_class);
  const mould = checkMouldTime(sample.sampled_at, sample.demoulded_at);
  const mouldD = mouldDuration(sample.sampled_at, sample.demoulded_at);
  const mouldText = mouldD ? t('samples.mould.duration', { h: mouldD.hours, m: mouldD.minutes }) : '';
  const canMould = permissions.has('samples.write');
  const mouldLocal = sample.demoulded_at ? new Date(Date.parse(sample.demoulded_at) + 3 * 3600_000).toISOString().slice(0, 16) : '';
  const travel = travelMinutes(sample.truck_departure_time, sample.truck_arrival_time);
  const travelLate = travel !== null && maxTruck !== null && travel > maxTruck;
  const sets = setResults(specimens, sessions);
  const fck = fckFor(sample.concrete_class, specimens[0]?.specimen_type ?? 'cube_150');
  const groupRows = sameVolume.map((s) => ({ id: s.id, no: s.sample_no, result: setResults(s.sample_specimens, s.test_sessions).get(28) ?? null }));
  const validGroup = groupRows.filter((g) => g.result?.valid && g.result.fci !== null).map((g) => g.result!.fci!);
  const group = fck !== null ? evaluateGroup(validGroup, fck) : null;

  const fresh: { label: MessageKey; value: number | undefined; unit: string; digits: number }[] = [
    { label: 'samples.f.slump', value: fm.slump_mm, unit: 'mm', digits: 0 },
    { label: 'samples.f.flow', value: fm.flow_mm, unit: 'mm', digits: 0 },
    { label: 'samples.f.concreteTemp', value: fm.concrete_temp_c, unit: '°C', digits: 1 },
    { label: 'samples.f.ambientTemp', value: fm.ambient_temp_c, unit: '°C', digits: 1 },
    { label: 'samples.f.air', value: fm.air_content_pct, unit: '%', digits: 1 },
    { label: 'samples.f.freshDensity', value: fm.fresh_density_kg_m3, unit: 'kg/m³', digits: 0 },
  ];
  const reasonKey: Record<SetResult['reason'], MessageKey> = {
    ok: 'samples.setOk',
    too_few: 'samples.setTooFew',
    range: 'samples.setRange',
    below_7_day: 'samples.setBelow7',
  };
  const result28 = sets.get(28)?.fci;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard/samples" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
          <Icons.arrowRight width={16} height={16} className="rotate-180" /> {t('samples.title')}
        </Link>
        <span className="flex flex-wrap gap-2">
          {permissions.has('ebis.write') ? (
            <Link
              href={`/dashboard/ebis?sample=${sample.id}`}
              className="press inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink hover:bg-surface-hover"
            >
              <Icons.ebis width={16} height={16} /> {t('samples.ebisRecord')}
            </Link>
          ) : null}
          {permissions.has('quality.write') ? (
            <Link
              href={`/dashboard/quality?sample=${sample.id}&title=${encodeURIComponent(t('samples.ncTitleFor', { no: sample.sample_no }))}`}
              className="press inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink hover:bg-surface-hover"
            >
              <Icons.quality width={16} height={16} /> {t('samples.openNc')}
            </Link>
          ) : null}
        <Link
          href={`/dashboard/samples/${sample.id}/report`}
          className="press inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink hover:bg-surface-hover"
        >
          <Icons.report width={16} height={16} /> {t('samples.report')}
        </Link>
        </span>
      </div>
      {sp.created ? (
        <div className="mb-4">
          <Alert tone="success">{t('samples.created', { no: sample.sample_no })}</Alert>
        </div>
      ) : null}
      {sp.tested ? (
        <div className="mb-4">
          <Alert tone="success">{t('samples.testedSaved', { age: sp.tested })}</Alert>
        </div>
      ) : null}
      {slump === 'low' || slump === 'high' ? (
        <div className="mb-4">
          <Alert tone="error">{t(slump === 'low' ? 'samples.slumpLow' : 'samples.slumpHigh', { slump: `${consistencyValue ?? 0}${sample.consistency_class?.startsWith('C') ? '' : ' mm'}`, cls: sample.consistency_class ?? '' })}</Alert>
        </div>
      ) : null}
      {mould === 'low' || mould === 'high' ? (
        <div className="mb-4">
          <Alert tone="warning">{t(mould === 'low' ? 'samples.mould.low' : 'samples.mould.high', { d: mouldText })}</Alert>
        </div>
      ) : null}
      {travelLate ? (
        <div className="mb-4">
          <Alert tone="warning">{t('samples.travelLate', { min: travel ?? 0, max: maxTruck ?? 0 })}</Alert>
        </div>
      ) : null}

      <PageBand
        image="/img/numune-silo.webp"
        imagePosition="object-[70%_60%]"
        title={sample.sample_no}
        description={[sample.concrete_class, sample.consistency_class, sample.customer_name, sample.site_name, sample.structural_element].filter(Boolean).join(' · ')}
        stats={[
          { label: t('samples.f.sampledAt'), value: formatDate(locale, sample.sampled_at, 'short') },
          { label: t('samples.specimenCount'), value: specimens.length },
          ...(result28 != null ? [{ label: t('samples.result28'), value: formatNumber(result28, locale, 1), suffix: 'MPa' }] : []),
        ]}
      />

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader
              title={t('samples.conformityTitle')}
              description={t('samples.conformityIntro')}
              action={
                group && group.conformity !== 'no_data' ? (
                  <Badge tone={group.conformity === 'conforming' ? 'success' : 'danger'}>{t(`samples.conf.${group.conformity}` as MessageKey)}</Badge>
                ) : (
                  <Badge tone="neutral">{t('samples.conf.no_data')}</Badge>
                )
              }
            />
            {fck === null ? (
              <p className="text-sm text-ink-soft">{t('samples.noClass')}</p>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-ink-soft">{t('samples.fckLine', { cls: sample.concrete_class ?? '', fck })}</p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead className="text-left text-xs text-ink-soft">
                      <tr className="border-b border-line">
                        <th className="py-2 pr-3 font-medium">{t('samples.f.sampleNo')}</th>
                        <th className="py-2 pr-3 font-medium">{t('samples.setResult28')}</th>
                        <th className="py-2 pr-3 font-medium">{t('samples.setValidity')}</th>
                      </tr>
                    </thead>
                    <tbody className="tabular divide-y divide-line">
                      {groupRows.map((g) => (
                        <tr key={g.id} className={g.id === sample.id ? 'bg-accent-50/50' : undefined}>
                          <td className="py-2 pr-3">
                            <Link href={`/dashboard/samples/${g.id}`} className="font-semibold text-link hover:text-accent-400">
                              {g.no}
                            </Link>
                          </td>
                          <td className="py-2 pr-3 font-semibold text-ink">{g.result?.fci != null ? `${formatNumber(g.result.fci, locale, 1)} MPa` : '—'}</td>
                          <td className="py-2 pr-3 text-ink-soft">{g.result ? t(reasonKey[g.result.reason]) : t('samples.waiting28')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {group && group.n > 0 ? (
                  <ul className="space-y-1 text-sm">
                    {group.meanCriterion ? (
                      <li className={group.meanCriterion.ok ? 'text-success' : 'text-danger'}>
                        {group.meanCriterion.ok ? '✓' : '✗'}{' '}
                        {t('samples.crit1', { n: group.n, fcm: formatNumber(group.fcm ?? 0, locale, 1), req: formatNumber(group.meanCriterion.required, locale, 1) })}
                      </li>
                    ) : null}
                    {group.minCriterion ? (
                      <li className={group.minCriterion.ok ? 'text-success' : 'text-danger'}>
                        {group.minCriterion.ok ? '✓' : '✗'}{' '}
                        {t('samples.crit2', { low: formatNumber(group.minCriterion.lowest, locale, 1), req: formatNumber(group.minCriterion.required, locale, 1) })}
                      </li>
                    ) : null}
                  </ul>
                ) : null}
                <p className="text-xs text-ink-soft">{t('samples.volumeNote')}</p>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title={t('samples.scheduleTitle')}
              description={t('samples.scheduleIntro')}
              action={<Badge tone={STATUS_TONE[sample.status]}>{t(`samples.status.${sample.status}` as MessageKey)}</Badge>}
            />
            <div className="space-y-5">
              {ages.map((age) => {
                const groupSpec = specimens.filter((s) => s.planned_test_age_days === age);
                const due = dueOn(sample.sampled_at, age);
                const set = sets.get(age);
                const waiting = groupSpec.filter((g) => g.status === 'curing' || g.status === 'ready');
                const session = sessions.find((s) => s.test_age_days === age);
                const late = waiting.length > 0 && due < today;
                return (
                  <div key={age} className="rounded-xl border border-line">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-alt px-4 py-3">
                      <div>
                        <p className="font-display text-lg font-bold text-ink">{t('samples.ageDays', { age })}</p>
                        <p className="text-xs text-ink-soft">
                          {t('samples.dueOn', { date: formatDate(locale, `${due}T12:00:00Z`, 'short') })}
                          {late ? <span className="ml-2 font-semibold text-danger">{t('samples.late')}</span> : null}
                          {waiting.length > 0 && due === today ? <span className="ml-2 font-semibold text-warning">{t('samples.today')}</span> : null}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {set?.fci != null ? (
                          <span className="text-right">
                            <span className="block text-[11px] text-ink-soft">{t('samples.setResultShort')}</span>
                            <span className={cx('font-display tabular text-2xl font-bold', set.valid ? 'text-ink' : 'text-danger')}>
                              {formatNumber(set.fci, locale, 1)} MPa
                            </span>
                            {!set.valid ? <span className="block text-[11px] font-semibold text-danger">{t(reasonKey[set.reason])}</span> : null}
                          </span>
                        ) : null}
                        {canTest && waiting.length > 0 ? (
                          <Link
                            href={`/dashboard/laboratory/test?sample=${sample.id}&age=${age}`}
                            className="press inline-flex h-9 items-center gap-2 rounded-lg bg-accent-500 px-3 text-sm font-semibold text-page hover:bg-accent-400"
                          >
                            <Icons.lab width={16} height={16} /> {t('samples.enterResults')}
                          </Link>
                        ) : null}
                        {session && session.status === 'completed' && canApprove ? <ApproveButton id={session.id} /> : null}
                        {session?.status === 'approved' ? <Badge tone="success">{t('samples.approvedBadge')}</Badge> : null}
                      </div>
                    </div>
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-ink-soft">
                        <tr>
                          <th className="px-4 py-2 font-medium">#</th>
                          <th className="px-4 py-2 font-medium">{t('samples.f.specimenType')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.f.load')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.strength')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.density')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.f.status')}</th>
                        </tr>
                      </thead>
                      <tbody className="tabular divide-y divide-line">
                        {groupSpec.map((g) => {
                          const hit = resultBySpecimen.get(g.id);
                          const raw = hit?.r.raw_measurements as { max_load_kn?: number } | undefined;
                          const det = hit?.r.calc_details as { densityKgM3?: number | null } | null | undefined;
                          const out = hit?.r.status === 'invalidated';
                          return (
                            <tr key={g.id} className={out ? 'text-ink-muted' : undefined}>
                              <td className="px-4 py-2 font-semibold">{g.specimen_no}</td>
                              <td className="px-4 py-2">{t(`samples.types.${g.specimen_type}` as MessageKey)}</td>
                              <td className="px-4 py-2">{raw?.max_load_kn != null ? `${formatNumber(raw.max_load_kn, locale, 1)} kN` : '—'}</td>
                              <td className={cx('px-4 py-2 font-semibold', out ? 'line-through' : 'text-ink')}>
                                {hit?.r.calc_value != null ? `${formatNumber(hit.r.calc_value, locale, 1)} MPa` : '—'}
                              </td>
                              <td className="px-4 py-2">{det?.densityKgM3 ? `${det.densityKgM3} kg/m³` : '—'}</td>
                              <td className="px-4 py-2">
                                {out ? (
                                  <span className="text-xs">
                                    {t('samples.excludedBadge')}: {hit?.r.invalidation_reason}
                                  </span>
                                ) : (
                                  <span className="flex flex-wrap items-center gap-2">
                                    <Badge tone={g.status === 'tested' ? 'success' : 'neutral'}>{t(`samples.specimenStatus.${g.status}` as MessageKey)}</Badge>
                                    {hit && canTest && session?.status !== 'approved' ? <ExcludeButton id={hit.r.id} /> : null}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t('samples.sectionFresh')} />
            <dl className="grid grid-cols-2 gap-4">
              {fresh.map((f) => (
                <div key={f.label}>
                  <dt className="text-xs text-ink-soft">{t(f.label)}</dt>
                  <dd
                    className={cx(
                      'font-display tabular text-xl font-bold',
                      f.label === 'samples.f.slump' && (slump === 'low' || slump === 'high') ? 'text-danger' : 'text-ink',
                    )}
                  >
                    {f.value != null ? `${formatNumber(f.value, locale, f.digits)} ${f.unit}` : '—'}
                  </dd>
                </div>
              ))}
            </dl>
            {sample.consistency_class ? (
              <p className="mt-3 text-xs text-ink-soft">
                {t('samples.f.consistency')}: {sample.consistency_class}
                {slump === 'ok' ? ` · ${t('samples.slumpOk')}` : ''}
              </p>
            ) : null}
          </Card>
          <Card>
            <CardHeader title={t('samples.mould.title')} description={t('samples.mould.intro')} />
            {mouldD !== null ? <p className={cx('mb-3 text-sm font-semibold', mould === 'ok' ? 'text-success' : 'text-warning')}>{t('samples.mould.hours', { d: mouldText })}</p> : <p className="mb-3 text-sm text-ink-soft">{t('samples.mould.none')}</p>}
            {canMould ? <MouldForm id={sample.id} value={mouldLocal} /> : null}
          </Card>
          {canMould && sessions.length === 0 ? (
            <Card>
              <DeleteSampleForm id={sample.id} no={sample.sample_no} />
            </Card>
          ) : null}
          <Card>
            <CardHeader title={t('samples.sectionSample')} />
            <dl className="space-y-3 text-sm">
              {(
                [
                  ['samples.f.customer', sample.customer_name],
                  ['samples.f.site', sample.site_name],
                  ['samples.f.deliveryNote', sample.delivery_note_no],
                  ['samples.f.truckPlate', sample.truck_plate],
                  ['samples.f.truckTime', sample.truck_departure_time?.slice(0, 5) ?? null],
                  ['samples.f.truckArrival', sample.truck_arrival_time?.slice(0, 5) ?? null],
                  ['samples.travelTime', travel !== null ? t('samples.minutes', { min: travel }) : null],
                  ['samples.f.element', sample.structural_element],
                  ['samples.f.location', sample.sampling_location],
                  ['aggregate.f.notes', sample.notes],
                ] as [MessageKey, string | null][]
              ).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-line pb-2 last:border-0">
                  <dt className="text-ink-soft">{t(label)}</dt>
                  <dd className={cx('text-right font-medium', label === 'samples.travelTime' && travelLate ? 'text-warning' : 'text-ink')}>{value ?? '—'}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function SampleDetailPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; tested?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SampleDetail {...props} />
    </Suspense>
  );
}
