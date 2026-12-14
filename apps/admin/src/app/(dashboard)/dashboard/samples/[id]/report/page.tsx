import { evaluateSet, fckFor, meanStrength, mouldDuration, travelMinutes } from '@betoniq/calculations';
import { formatDate, type MessageKey } from '@betoniq/shared';
import { uuidSchema } from '@betoniq/validation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { decisionChanged, loadVolume } from '@/lib/conformity-store';
import { Icons } from '@/components/icons';
import { PageSkeleton } from '@/components/ui';
import { requireActiveCompany, signedAssetUrl } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { dueOn, getSample } from '@/lib/samples';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { PrintButton } from './print-button';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.report') };
}

async function Report({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { company }, t, locale] = await Promise.all([params, requireActiveCompany(), getT(), getLocale()]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const data = await getSample(company.company_id, id);
  if (!data) notFound();
  const { sample, specimens, sessions } = data;
  const supabase = await createSupabaseServerClient();
  const { data: settings } = await supabase
    .from('company_settings')
    .select('display_name, logo_path, address, city, phone, email, report_title, report_footer, signatory_labels, brand_primary_color')
    .eq('company_id', company.company_id)
    .maybeSingle();
  const logo = await signedAssetUrl(settings?.logo_path);
  const signatories = (settings?.signatory_labels as string[] | null) ?? [];
  const color = settings?.brand_primary_color ?? '#06BCB3';
  const resultBySpecimen = new Map(sessions.flatMap((s) => s.results.map((r) => [r.sample_specimen_id, r] as const)));
  const ages = [...new Set(specimens.map((s) => s.planned_test_age_days).filter((a): a is number => a !== null))].sort((a, b) => a - b);
  const fck = fckFor(sample.concrete_class, specimens[0]?.specimen_type ?? 'cube_150');
  const fm = sample.field_measurements;
  const travel = travelMinutes(sample.truck_departure_time, sample.truck_arrival_time);
  // Set results per age; the valid 7-day result feeds the 28-day rule.
  const setByAge = new Map<number, ReturnType<typeof evaluateSet> | null>();
  for (const age of ages) {
    const vals = specimens
      .filter((s) => s.planned_test_age_days === age)
      .map((g) => resultBySpecimen.get(g.id))
      .filter((r) => r && r.status !== 'invalidated' && r.calc_value != null)
      .map((r) => r!.calc_value!);
    const seven = age === 28 && setByAge.get(7)?.valid ? setByAge.get(7)!.fci : null;
    setByAge.set(age, vals.length ? evaluateSet(vals, seven) : null);
  }

  // Conformity of the concrete volume (same day, site and class) this sample belongs to, with the recorded decision.
  const volumeKey = sample.concrete_class ? `${new Date(Date.parse(sample.sampled_at) + 3 * 3600_000).toISOString().slice(0, 10)}|${sample.site_name ?? ''}|${sample.concrete_class}` : null;
  const volume = volumeKey ? await loadVolume(company.company_id, volumeKey) : null;
  const { data: decisionRow } = volumeKey
    ? await supabase
        .from('conformity_evaluations')
        .select('decision, evaluated_at, note, approved_by, results')
        .eq('company_id', company.company_id)
        .eq('group_key', volumeKey)
        .eq('status', 'current')
        .order('evaluated_at', { ascending: false })
        .limit(1)
        .maybeSingle()
    : { data: null };
  const decision = decisionRow ? { decision: decisionRow.decision as 'conforming' | 'nonconforming', evaluated_at: decisionRow.evaluated_at, note: decisionRow.note, id: '', fcm: (decisionRow.results as { fcm?: number | null }).fcm ?? null, n: (decisionRow.results as { n?: number | null }).n ?? null } : null;
  const decisionStale = decision ? decisionChanged(decision, volume?.group ?? null) : false;
  const { data: approver } = decisionRow ? await supabase.from('profiles').select('full_name').eq('id', decisionRow.approved_by).maybeSingle() : { data: null };
  const approverName = approver?.full_name?.trim() || null;

  const mouldD = mouldDuration(sample.sampled_at, sample.demoulded_at);
  const dateTime = (iso: string) => new Date(iso).toLocaleString(locale === 'en' ? 'en-GB' : 'tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' });
  const info: [MessageKey, string | null][] = [
    ['samples.f.sampleNo', sample.sample_no],
    ['samples.f.sampledAt', new Date(sample.sampled_at).toLocaleString(locale === 'en' ? 'en-GB' : 'tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' })],
    ['samples.f.concreteClass', sample.concrete_class],
    ['samples.f.consistency', sample.consistency_class],
    ['samples.f.customer', sample.customer_name],
    ['samples.f.site', sample.site_name],
    ['samples.f.element', sample.structural_element],
    ['samples.f.deliveryNote', sample.delivery_note_no],
    ['samples.f.truckPlate', sample.truck_plate],
    ['samples.f.truckTime', sample.truck_departure_time?.slice(0, 5) ?? null],
    ['samples.f.truckArrival', sample.truck_arrival_time?.slice(0, 5) ?? null],
    ['samples.travelTime', travel !== null ? t('samples.minutes', { min: travel }) : null],
    ['samples.mould.at', sample.demoulded_at ? dateTime(sample.demoulded_at) : null],
    ['samples.mould.stay', mouldD ? t('samples.mould.duration', { h: mouldD.hours, m: mouldD.minutes }) : null],
  ];
  const freshRows: [MessageKey, string | null][] = [
    ['samples.f.slump', fm.slump_mm != null ? `${fm.slump_mm} mm` : null],
    ['samples.f.concreteTemp', fm.concrete_temp_c != null ? `${formatNumber(fm.concrete_temp_c, locale, 1)} °C` : null],
    ['samples.f.ambientTemp', fm.ambient_temp_c != null ? `${formatNumber(fm.ambient_temp_c, locale, 1)} °C` : null],
    ['samples.f.air', fm.air_content_pct != null ? `%${formatNumber(fm.air_content_pct, locale, 1)}` : null],
    ['samples.f.freshDensity', fm.fresh_density_kg_m3 != null ? `${fm.fresh_density_kg_m3} kg/m³` : null],
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/dashboard/samples/${sample.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
          <Icons.arrowRight width={16} height={16} className="rotate-180" /> {sample.sample_no}
        </Link>
        <PrintButton />
      </div>

      <article className="paper mx-auto max-w-[210mm] bg-surface p-8 text-[13px] text-ink shadow-sm ring-1 ring-line print:p-0 print:shadow-none print:ring-0">
        <header className="flex items-start justify-between gap-6 border-b-4 pb-4" style={{ borderColor: color }}>
          <div className="flex items-center gap-4">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="h-14 w-auto object-contain" />
            ) : null}
            <div>
              <p className="text-lg font-bold">{settings?.display_name ?? company.company_name}</p>
              <p className="text-xs text-ink-soft">{[settings?.address, settings?.city, settings?.phone, settings?.email].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-base font-bold">{settings?.report_title || t('samples.reportTitle')}</p>
            <p className="text-xs text-ink-soft">{t('samples.reportDate', { date: formatDate(locale, new Date().toISOString(), 'short') })}</p>
          </div>
        </header>

        <section className="mt-5 grid grid-cols-2 gap-x-8 gap-y-1.5">
          {info.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-line py-1">
              <span className="text-ink-soft">{t(k)}</span>
              <span className="text-right font-semibold">{v ?? '—'}</span>
            </div>
          ))}
        </section>

        <h2 className="mt-6 mb-2 text-sm font-bold uppercase tracking-wide" style={{ color }}>
          {t('samples.sectionFresh')}
        </h2>
        <div className="grid grid-cols-5 gap-2">
          {freshRows.map(([k, v]) => (
            <div key={k} className="rounded border border-line p-2">
              <p className="text-[11px] text-ink-soft">{t(k)}</p>
              <p className="font-bold">{v ?? '—'}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-6 mb-2 text-sm font-bold uppercase tracking-wide" style={{ color }}>
          {t('samples.reportResults')}
        </h2>
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="bg-surface-alt text-left">
              <th className="border border-line px-2 py-1">{t('samples.f.age')}</th>
              <th className="border border-line px-2 py-1">{t('samples.dueShort')}</th>
              <th className="border border-line px-2 py-1">#</th>
              <th className="border border-line px-2 py-1">{t('samples.f.specimenType')}</th>
              <th className="border border-line px-2 py-1">{t('samples.f.load')} (kN)</th>
              <th className="border border-line px-2 py-1">{t('samples.strength')} (MPa)</th>
              <th className="border border-line px-2 py-1">{t('samples.density')} (kg/m³)</th>
              <th className="border border-line px-2 py-1">{t('samples.setResultShort')} (MPa)</th>
            </tr>
          </thead>
          <tbody>
            {ages.flatMap((age) => {
              const group = specimens.filter((s) => s.planned_test_age_days === age);
              const values = group
                .map((g) => resultBySpecimen.get(g.id))
                .filter((r) => r && r.status !== 'invalidated' && r.calc_value != null)
                .map((r) => r!.calc_value!);
              const set = setByAge.get(age) ?? null;
              return group.map((g, i) => {
                const r = resultBySpecimen.get(g.id);
                const raw = r?.raw_measurements as { max_load_kn?: number } | undefined;
                const det = r?.calc_details as { densityKgM3?: number | null } | null | undefined;
                const out = r?.status === 'invalidated';
                return (
                  <tr key={g.id} className={out ? 'text-ink-muted' : undefined}>
                    {i === 0 ? (
                      <>
                        <td rowSpan={group.length} className="border border-line px-2 py-1 font-bold">
                          {age}
                        </td>
                        <td rowSpan={group.length} className="border border-line px-2 py-1">
                          {formatDate(locale, `${dueOn(sample.sampled_at, age)}T12:00:00Z`, 'short')}
                        </td>
                      </>
                    ) : null}
                    <td className="border border-line px-2 py-1">{g.specimen_no}</td>
                    <td className="border border-line px-2 py-1">{t(`samples.types.${g.specimen_type}` as MessageKey)}</td>
                    <td className="border border-line px-2 py-1">{raw?.max_load_kn != null ? formatNumber(raw.max_load_kn, locale, 1) : '—'}</td>
                    <td className={`border border-line px-2 py-1 font-semibold ${out ? 'line-through' : ''}`}>
                      {r?.calc_value != null ? formatNumber(r.calc_value, locale, 1) : '—'}
                      {out ? ` (${t('samples.excludedBadge')})` : ''}
                    </td>
                    <td className="border border-line px-2 py-1">{det?.densityKgM3 ?? '—'}</td>
                    {i === 0 ? (
                      <td rowSpan={group.length} className="border border-line px-2 py-1 font-bold">
                        {set?.fci != null ? formatNumber(set.fci, locale, 1) : meanStrength(values) ?? '—'}
                        {set && !set.valid ? <span className="block text-[10px] font-normal text-danger">{t('samples.invalidShort')}</span> : null}
                      </td>
                    ) : null}
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
        {fck !== null ? <p className="mt-2 text-[11px] text-ink-soft">{t('samples.fckLine', { cls: sample.concrete_class ?? '', fck })}</p> : null}
        <p className="mt-1 text-[11px] text-ink-soft">{t('samples.reportMethod')}</p>

        {volume?.group && volume.group.conformity !== 'no_data' ? (
          <section className="mt-6 break-inside-avoid">
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wide" style={{ color }}>
              {t('samples.conformityTitle')}
            </h2>
            <div className="rounded border border-line p-3">
              <p className="text-[12px] text-ink-soft">
                {t('samples.reportVolume', { day: formatDate(locale, `${volume.day}T12:00:00Z`, 'short'), site: volume.site ?? '—', cls: volume.concreteClass, count: volume.samples.length })}
              </p>
              <ul className="mt-2 space-y-0.5 text-[12px]">
                {volume.group.meanCriterion ? (
                  <li>
                    {volume.group.meanCriterion.ok ? '✓' : '✗'}{' '}
                    {t('samples.crit1', { n: volume.group.n, fcm: formatNumber(volume.group.fcm ?? 0, locale, 1), req: formatNumber(volume.group.meanCriterion.required, locale, 1) })}
                  </li>
                ) : null}
                {volume.group.minCriterion ? (
                  <li>
                    {volume.group.minCriterion.ok ? '✓' : '✗'}{' '}
                    {t('samples.crit2', { low: formatNumber(volume.group.minCriterion.lowest, locale, 1), req: formatNumber(volume.group.minCriterion.required, locale, 1) })}
                  </li>
                ) : null}
              </ul>
              <p className="mt-2 text-[12px] text-ink-soft">{t('samples.reportCalc', { result: t(`samples.conf.${volume.group.conformity}` as MessageKey) })}</p>
              {decision ? (
                <>
                  <p className="mt-1 text-[13px] font-bold">
                    {approverName
                      ? t('samples.reportDecisionBy', { decision: t(`samples.conf.${decision.decision}` as MessageKey), who: approverName, date: dateTime(decision.evaluated_at) })
                      : t('samples.reportDecisionByNoName', { decision: t(`samples.conf.${decision.decision}` as MessageKey), date: dateTime(decision.evaluated_at) })}
                  </p>
                  {decision.note ? <p className="text-[12px]">{t('samples.reportDecisionNote', { note: decision.note })}</p> : null}
                  {decisionStale ? <p className="mt-1 text-[12px] font-semibold text-danger">{t('samples.reportDecisionChanged')}</p> : null}
                </>
              ) : (
                <p className="mt-1 text-[12px] font-semibold text-danger">{t('samples.reportDecisionNone')}</p>
              )}
              <p className="mt-2 text-[10px] text-ink-soft">{t('samples.volumeNote')}</p>
            </div>
          </section>
        ) : null}

        {signatories.length ? (
          <section className="mt-10 grid gap-6" style={{ gridTemplateColumns: `repeat(${signatories.length}, minmax(0, 1fr))` }}>
            {signatories.map((s) => (
              <div key={s} className="text-center">
                <div className="mb-1 h-14 border-b border-concrete-400" />
                <p className="text-[11px] font-semibold">{s}</p>
              </div>
            ))}
          </section>
        ) : null}

        {settings?.report_footer ? <footer className="mt-8 border-t border-line pt-2 text-[10px] text-ink-soft">{settings.report_footer}</footer> : null}
      </article>
    </>
  );
}

export default function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Report params={params} />
    </Suspense>
  );
}
