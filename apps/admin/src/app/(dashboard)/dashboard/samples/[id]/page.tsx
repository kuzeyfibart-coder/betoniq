import { meanStrength } from '@betoniq/calculations';
import { formatDate, type MessageKey } from '@betoniq/shared';
import { uuidSchema } from '@betoniq/validation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { Icons } from '@/components/icons';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { STATUS_TONE, dueOn, getSample, todayTr } from '@/lib/samples';

import { ApproveButton } from './approve-button';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.detailTitle') };
}

async function SampleDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; tested?: string }> }) {
  const [{ id }, sp, { company, permissions }, t, locale] = await Promise.all([params, searchParams, requireActiveCompany(), getT(), getLocale()]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const data = await getSample(company.company_id, id);
  if (!data) notFound();
  const { sample, specimens, sessions } = data;
  const { today } = todayTr();
  const fm = sample.field_measurements;
  const ages = [...new Set(specimens.map((s) => s.planned_test_age_days).filter((a): a is number => a !== null))].sort((a, b) => a - b);
  const resultBySpecimen = new Map(sessions.flatMap((s) => s.results.map((r) => [r.sample_specimen_id, { r, s }] as const)));
  const canTest = permissions.has('lab.write');
  const toMin = (v: string | null) => (v ? Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5)) : null);
  const dep = toMin(sample.truck_departure_time);
  const arr = toMin(sample.truck_arrival_time);
  const travel = dep !== null && arr !== null ? t('samples.minutes', { min: (arr - dep + 1440) % 1440 }) : null;
  const canApprove = permissions.has('lab.approve');

  const fresh: { label: MessageKey; value: number | undefined; unit: string; digits: number }[] = [
    { label: 'samples.f.slump', value: fm.slump_mm, unit: 'mm', digits: 0 },
    { label: 'samples.f.concreteTemp', value: fm.concrete_temp_c, unit: '°C', digits: 1 },
    { label: 'samples.f.ambientTemp', value: fm.ambient_temp_c, unit: '°C', digits: 1 },
    { label: 'samples.f.air', value: fm.air_content_pct, unit: '%', digits: 1 },
    { label: 'samples.f.freshDensity', value: fm.fresh_density_kg_m3, unit: 'kg/m³', digits: 0 },
  ];

  return (
    <>
      <Link href="/dashboard/samples" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-concrete-500 hover:text-graphite-900">
        <Icons.arrowRight width={16} height={16} className="rotate-180" /> {t('samples.title')}
      </Link>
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
      <PageBand
        image="/img/kupler.jpg"
        imagePosition="object-[70%_60%]"
        title={sample.sample_no}
        description={[sample.concrete_class, sample.customer_name, sample.site_name, sample.structural_element].filter(Boolean).join(' · ')}
        stats={[
          { label: t('samples.f.sampledAt'), value: formatDate(locale, sample.sampled_at, 'short') },
          { label: t('samples.specimenCount'), value: specimens.length },
        ]}
      />

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader
              title={t('samples.scheduleTitle')}
              description={t('samples.scheduleIntro')}
              action={<Badge tone={STATUS_TONE[sample.status]}>{t(`samples.status.${sample.status}` as MessageKey)}</Badge>}
            />
            <div className="space-y-5">
              {ages.map((age) => {
                const group = specimens.filter((s) => s.planned_test_age_days === age);
                const due = dueOn(sample.sampled_at, age);
                const values = group.map((g) => resultBySpecimen.get(g.id)?.r.calc_value).filter((v): v is number => v != null);
                const mean = meanStrength(values);
                const waiting = group.filter((g) => g.status === 'curing' || g.status === 'ready');
                const session = sessions.find((s) => s.test_age_days === age);
                const late = waiting.length > 0 && due < today;
                return (
                  <div key={age} className="rounded-xl border border-concrete-200">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-concrete-200 bg-concrete-50 px-4 py-3">
                      <div>
                        <p className="font-display text-lg font-bold text-graphite-900">{t('samples.ageDays', { age })}</p>
                        <p className="text-xs text-concrete-500">
                          {t('samples.dueOn', { date: formatDate(locale, `${due}T12:00:00Z`, 'short') })}
                          {late ? <span className="ml-2 font-semibold text-red-600">{t('samples.late')}</span> : null}
                          {waiting.length > 0 && due === today ? <span className="ml-2 font-semibold text-amber-700">{t('samples.today')}</span> : null}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {mean !== null ? (
                          <span className="text-right">
                            <span className="block text-[11px] text-concrete-500">{t('samples.mean')}</span>
                            <span className="font-display tabular text-2xl font-bold text-graphite-900">{formatNumber(mean, locale, 1)} MPa</span>
                          </span>
                        ) : null}
                        {canTest && waiting.length > 0 ? (
                          <Link
                            href={`/dashboard/laboratory/test?sample=${sample.id}&age=${age}`}
                            className="press inline-flex h-9 items-center gap-2 rounded-lg bg-accent-500 px-3 text-sm font-semibold text-graphite-950 hover:bg-accent-400"
                          >
                            <Icons.lab width={16} height={16} /> {t('samples.enterResults')}
                          </Link>
                        ) : null}
                        {session && session.status === 'completed' && canApprove ? <ApproveButton id={session.id} /> : null}
                        {session?.status === 'approved' ? <Badge tone="success">{t('samples.approvedBadge')}</Badge> : null}
                      </div>
                    </div>
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-concrete-500">
                        <tr>
                          <th className="px-4 py-2 font-medium">#</th>
                          <th className="px-4 py-2 font-medium">{t('samples.f.specimenType')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.f.load')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.strength')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.density')}</th>
                          <th className="px-4 py-2 font-medium">{t('samples.f.status')}</th>
                        </tr>
                      </thead>
                      <tbody className="tabular divide-y divide-concrete-100">
                        {group.map((g) => {
                          const hit = resultBySpecimen.get(g.id);
                          const raw = hit?.r.raw_measurements as { max_load_kn?: number } | undefined;
                          const det = hit?.r.calc_details as { densityKgM3?: number | null } | null | undefined;
                          return (
                            <tr key={g.id}>
                              <td className="px-4 py-2 font-semibold text-graphite-800">{g.specimen_no}</td>
                              <td className="px-4 py-2 text-graphite-700">{t(`samples.types.${g.specimen_type}` as MessageKey)}</td>
                              <td className="px-4 py-2 text-graphite-700">{raw?.max_load_kn != null ? `${formatNumber(raw.max_load_kn, locale, 1)} kN` : '—'}</td>
                              <td className="px-4 py-2 font-semibold text-graphite-900">
                                {hit?.r.calc_value != null ? `${formatNumber(hit.r.calc_value, locale, 1)} MPa` : '—'}
                              </td>
                              <td className="px-4 py-2 text-graphite-700">{det?.densityKgM3 ? `${det.densityKgM3} kg/m³` : '—'}</td>
                              <td className="px-4 py-2">
                                <Badge tone={g.status === 'tested' ? 'success' : 'neutral'}>{t(`samples.specimenStatus.${g.status}` as MessageKey)}</Badge>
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
            <p className="mt-4 text-xs text-concrete-500">{t('samples.conformityLater')}</p>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title={t('samples.sectionFresh')} />
            <dl className="grid grid-cols-2 gap-4">
              {fresh.map((f) => (
                <div key={f.label}>
                  <dt className="text-xs text-concrete-500">{t(f.label)}</dt>
                  <dd className="font-display tabular text-xl font-bold text-graphite-900">
                    {f.value != null ? `${formatNumber(f.value, locale, f.digits)} ${f.unit}` : '—'}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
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
                  ['samples.travelTime', travel],
                  ['samples.f.element', sample.structural_element],
                  ['samples.f.location', sample.sampling_location],
                  ['aggregate.f.notes', sample.notes],
                ] as [MessageKey, string | null][]
              ).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-concrete-100 pb-2 last:border-0">
                  <dt className="text-concrete-500">{t(label)}</dt>
                  <dd className="text-right font-medium text-graphite-900">{value ?? '—'}</dd>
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
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <SampleDetail {...props} />
    </Suspense>
  );
}
