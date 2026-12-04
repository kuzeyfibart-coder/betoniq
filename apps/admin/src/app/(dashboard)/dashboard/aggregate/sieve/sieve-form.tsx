'use client';

import {
  STANDARD_SIEVES_MM,
  calculateSieveAnalysis,
  combineConformity,
  defaultSieveSet,
  evaluateSieve,
  evaluateSieveStandard,
  referenceEnvelope,
  type AggregateLimits,
  type SieveResult,
} from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import Link from 'next/link';
import { useActionState, useMemo, useState } from 'react';

import { saveSieveTestAction } from '@/app/actions/aggregate';
import { GradingChart, formatNumber, formatSize } from '@/components/aggregate-charts';
import { DeviceSelect, type DeviceOptionClient } from '@/components/device-select';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { Alert, Badge, Button, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../aggregate-forms';

export type AggregateOption = { id: string; label: string; upper: number | null; lower: number | null; limits: AggregateLimits };

function sieveSetFor(a: AggregateOption | null | undefined): number[] {
  const extra = [...(a?.limits.sieve ?? []).map((l) => l.sizeMm), ...referenceEnvelope(a?.limits, a?.lower ?? null, a?.upper ?? null).map((r) => r.sizeMm)];
  return [...new Set([...defaultSieveSet(a?.upper), ...extra])].sort((x, y) => y - x);
}

const toNum = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export function SaveButtons({ pending }: { pending: boolean }) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-3">
      <Button type="submit" name="final" value="true" disabled={pending}>
        <Icons.check width={18} height={18} />
        {pending ? t('common.saving') : t('aggregate.saveFinal')}
      </Button>
      <Button type="submit" name="final" value="false" variant="secondary" disabled={pending}>
        {t('aggregate.saveDraft')}
      </Button>
    </div>
  );
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function SieveFormInner({
  aggregates,
  initialAggregate,
  devices,
  onSaved,
}: {
  aggregates: AggregateOption[];
  initialAggregate: string;
  devices: DeviceOptionClient[];
  onSaved: () => void;
}) {
  const [state, formAction, pending] = useActionState(async (prev: Parameters<typeof saveSieveTestAction>[0], fd: FormData) => {
    const r = await saveSieveTestAction(prev, fd);
    if (r.status === 'success') onSaved();
    return r;
  }, initialFormState);
  const t = useT();
  const m = useMessage();
  const locale = useLocale();
  const e = state.fieldErrors ?? {};

  const [aggregateId, setAggregateId] = useState(initialAggregate);
  const aggregate = aggregates.find((a) => a.id === aggregateId) ?? null;
  const [sieves, setSieves] = useState<number[]>(() => sieveSetFor(aggregate));
  const [masses, setMasses] = useState<Record<string, string>>({});
  const [dry, setDry] = useState('');
  const [washed, setWashed] = useState('');
  const [pan, setPan] = useState('');

  function chooseAggregate(id: string) {
    setAggregateId(id);
    setSieves(sieveSetFor(aggregates.find((a) => a.id === id)));
  }

  const { result, problem } = useMemo((): { result: SieveResult | null; problem: string | null } => {
    const d = toNum(dry);
    const w = toNum(washed);
    if (d === null || w === null) return { result: null, problem: null };
    try {
      return {
        result: calculateSieveAnalysis({
          dryMassG: d,
          washedDryMassG: w,
          panMassG: toNum(pan) ?? 0,
          retained: sieves.map((s) => ({ sizeMm: s, massG: toNum(masses[String(s)] ?? '') ?? 0 })),
        }),
        problem: null,
      };
    } catch (error) {
      return { result: null, problem: (error as Error).message };
    }
  }, [dry, washed, pan, sieves, masses]);

  const own = result && aggregate ? evaluateSieve(result, aggregate.limits) : null;
  const standard = result && aggregate ? evaluateSieveStandard(result, aggregate.limits, aggregate.lower, aggregate.upper) : null;
  const conformity = own && standard ? { conformity: combineConformity(standard, own), failures: [...standard.failures, ...own.failures] } : null;
  const failing = new Set((conformity?.failures ?? []).flatMap((f) => (f.kind === 'sieve' ? [f.sizeMm] : [])));
  const envelope = (aggregate?.limits.sieve ?? []).map((l) => ({ sizeMm: l.sizeMm, min: l.minPassingPct ?? null, max: l.maxPassingPct ?? null }));
  const reference = referenceEnvelope(aggregate?.limits, aggregate?.lower ?? null, aggregate?.upper ?? null);
  const addable = STANDARD_SIEVES_MM.filter((s) => !sieves.includes(s));

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="grid gap-6 xl:grid-cols-5" noValidate>
      <div className="space-y-5 xl:col-span-2">
        {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        {Object.keys(e).length > 0 && !state.message ? <Alert tone="error">{t('aggregate.fixErrors')}</Alert> : null}

        <Field label={t('aggregate.f.aggregate')} name="aggregate_id" error={m(e.aggregate_id)}>
          <select id="aggregate_id" name="aggregate_id" value={aggregateId} onChange={(ev) => chooseAggregate(ev.target.value)} className={selectClass}>
            <option value="">{t('aggregate.choose')}</option>
            {aggregates.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('aggregate.f.testDate')} name="tested_on" error={m(e.tested_on)}>
            <Input name="tested_on" type="date" defaultValue={today()} max={today()} invalid={Boolean(e.tested_on)} />
          </Field>
          <Field label={t('aggregate.f.sampleRef')} name="sample_ref" error={m(e.sample_ref)}>
            <Input name="sample_ref" placeholder={t('aggregate.sampleRefPlaceholder')} invalid={Boolean(e.sample_ref)} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('aggregate.f.dryMass')} name="dry_mass_g" error={m(e.dry_mass_g)} hint="M1 · g">
            <Input name="dry_mass_g" inputMode="decimal" value={dry} onChange={(ev) => setDry(ev.target.value)} invalid={Boolean(e.dry_mass_g)} />
          </Field>
          <Field label={t('aggregate.f.washedMass')} name="washed_dry_mass_g" error={m(e.washed_dry_mass_g)} hint="M2 · g">
            <Input
              name="washed_dry_mass_g"
              inputMode="decimal"
              value={washed}
              onChange={(ev) => setWashed(ev.target.value)}
              invalid={Boolean(e.washed_dry_mass_g)}
            />
          </Field>
          <Field label={t('aggregate.f.panMass')} name="pan_mass_g" error={m(e.pan_mass_g)} hint="P · g">
            <Input name="pan_mass_g" inputMode="decimal" value={pan} onChange={(ev) => setPan(ev.target.value)} placeholder="0" invalid={Boolean(e.pan_mass_g)} />
          </Field>
        </div>

        <div>
          <div className="mb-2 flex items-end justify-between gap-3">
            <p className="text-sm font-medium text-graphite-800">{t('aggregate.retainedTitle')}</p>
            {addable.length ? (
              <select
                aria-label={t('aggregate.addSieve')}
                className="h-8 rounded-md border border-concrete-300 bg-white px-2 text-xs"
                value=""
                onChange={(ev) => {
                  const v = Number(ev.target.value);
                  if (v) setSieves((s) => [...s, v].sort((a, b) => b - a));
                }}
              >
                <option value="">+ {t('aggregate.addSieve')}</option>
                {addable.map((s) => (
                  <option key={s} value={s}>
                    {formatSize(s, locale)} mm
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          <div className="overflow-hidden rounded-xl border border-concrete-200">
            <table className="w-full text-sm">
              <thead className="bg-concrete-50 text-left text-xs text-concrete-500">
                <tr>
                  <th className="px-3 py-2 font-medium">{t('aggregate.sieveMm')}</th>
                  <th className="px-3 py-2 font-medium">{t('aggregate.retainedG')}</th>
                  <th className="px-3 py-2 text-right font-medium">{t('aggregate.passingPct')}</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {sieves.map((s) => {
                  const row = result?.rows.find((r) => r.sizeMm === s);
                  return (
                    <tr key={s} className={failing.has(s) ? 'bg-red-50' : undefined}>
                      <td className="font-display tabular px-3 py-1.5 font-semibold text-graphite-800">
                        {formatSize(s, locale)}
                        <input type="hidden" name="sieve_size" value={s} />
                      </td>
                      <td className="px-3 py-1.5">
                        <Input
                          name="sieve_mass"
                          id={`sieve_mass_${s}`}
                          aria-label={`${formatSize(s, locale)} mm ${t('aggregate.retainedG')}`}
                          inputMode="decimal"
                          value={masses[String(s)] ?? ''}
                          onChange={(ev) => setMasses((prev) => ({ ...prev, [String(s)]: ev.target.value }))}
                          placeholder="0"
                          className="h-8"
                        />
                      </td>
                      <td className={`tabular px-3 py-1.5 text-right font-semibold ${failing.has(s) ? 'text-red-600' : 'text-graphite-800'}`}>
                        {row ? formatNumber(row.passingPct, locale) : '—'}
                      </td>
                      <td className="pr-2">
                        <button
                          type="button"
                          aria-label={t('aggregate.removeSieve')}
                          className="rounded p-1 text-concrete-400 hover:bg-concrete-100 hover:text-graphite-700"
                          onClick={() => setSieves((list) => list.filter((x) => x !== s))}
                        >
                          <Icons.close width={14} height={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {e.retained ? <p className="mt-1 text-xs font-medium text-red-600">{m(e.retained)}</p> : null}
        </div>

        <DeviceSelect devices={devices} />
        <Field label={t('aggregate.f.notes')} name="notes" error={m(e.notes)}>
          <Textarea name="notes" rows={2} invalid={Boolean(e.notes)} />
        </Field>
        <SaveButtons pending={pending} />
      </div>

      <div className="space-y-4 xl:col-span-3">
        <div className="rounded-2xl border border-concrete-200 bg-white p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold text-graphite-900">{t('aggregate.gradingCurve')}</p>
            {own && standard ? (
              <span className="flex flex-wrap gap-2">
                <CheckBadge label={t('aggregate.legendStd')} value={standard.conformity} />
                <CheckBadge label={t('aggregate.legendOwn')} value={own.conformity} />
              </span>
            ) : null}
          </div>
          {result ? (
            <GradingChart
              sieves={sieves}
              envelope={envelope}
              reference={reference}
              legend={{ own: t('aggregate.legendOwn'), reference: t('aggregate.legendStd'), latest: t('aggregate.legendThisTest') }}
              series={[{ id: 'now', label: '', points: result.rows, highlight: true }]}
              locale={locale}
              title={t('aggregate.gradingCurve')}
            />
          ) : (
            <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-concrete-300 text-center text-sm text-concrete-500">
              <Icons.sieve width={32} height={32} className="mb-2 text-concrete-300" />
              {problem ? t(`aggregate.calc.${problem}` as MessageKey) : t('aggregate.chartEmpty')}
            </div>
          )}
          {standard?.unchecked?.length ? (
            <p className="mt-2 text-xs text-amber-700">
              {t('aggregate.uncheckedSieves', { sieves: standard.unchecked.map((s) => formatSize(s, locale)).join(', ') })}
            </p>
          ) : null}
          {aggregate && envelope.length === 0 && reference.length === 0 ? (
            <p className="mt-3 text-xs text-concrete-500">
              {t('aggregate.noEnvelope')}{' '}
              <Link href={`/dashboard/aggregate/${aggregate.id}`} className="font-semibold text-accent-700 hover:text-accent-600">
                {t('aggregate.enterLimits')}
              </Link>
            </p>
          ) : null}
        </div>

        {result ? (
          <dl className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-concrete-200 bg-white p-4">
              <dt className="text-xs text-concrete-500">{t('aggregate.fines')}</dt>
              <dd className={`font-display tabular mt-1 text-2xl font-bold ${conformity?.failures.some((f) => f.kind === 'fines') ? 'text-red-600' : 'text-graphite-900'}`}>
                %{formatNumber(result.finesPct, locale)}
              </dd>
            </div>
            <div className="rounded-xl border border-concrete-200 bg-white p-4">
              <dt className="text-xs text-concrete-500">{t('aggregate.totalRetained')}</dt>
              <dd className="font-display tabular mt-1 text-2xl font-bold text-graphite-900">{formatNumber(result.totalRetainedG, locale)} g</dd>
            </div>
            <div className="rounded-xl border border-concrete-200 bg-white p-4">
              <dt className="text-xs text-concrete-500">{t('aggregate.massBalance')}</dt>
              <dd className={`font-display tabular mt-1 text-2xl font-bold ${result.massBalanceWarning ? 'text-amber-600' : 'text-graphite-900'}`}>
                %{formatNumber(result.massBalancePct, locale, 2)}
              </dd>
            </div>
          </dl>
        ) : null}
        {result?.massBalanceWarning ? <Alert tone="warning">{t('aggregate.massBalanceWarning')}</Alert> : null}
      </div>
    </form>
  );
}

/** "Standart: Uygun" style chip. */
export function CheckBadge({ label, value }: { label: string; value: 'conforming' | 'nonconforming' | 'no_limits' | 'pending' }) {
  const t = useT();
  const tone = value === 'conforming' ? 'success' : value === 'nonconforming' ? 'danger' : 'neutral';
  return (
    <Badge tone={tone}>
      {label}: {t(`aggregate.conformity.${value}` as MessageKey)}
    </Badge>
  );
}

/** Remounts after a successful save so the next test starts from a clean form. */
export function SieveForm({ aggregates, initialAggregate, devices }: { aggregates: AggregateOption[]; initialAggregate: string; devices: DeviceOptionClient[] }) {
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState(false);
  const t = useT();
  return (
    <div className="space-y-4">
      {saved ? <Alert tone="success">{t('aggregate.savedNext')}</Alert> : null}
      <SieveFormInner
        key={round}
        aggregates={aggregates}
        devices={devices}
        initialAggregate={initialAggregate}
        onSaved={() => {
          setSaved(true);
          setRound((r) => r + 1);
        }}
      />
    </div>
  );
}
