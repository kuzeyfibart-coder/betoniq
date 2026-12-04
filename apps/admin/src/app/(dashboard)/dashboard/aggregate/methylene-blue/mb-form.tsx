'use client';

import { calculateMethyleneBlue, effectiveMbMax, evaluateMethyleneBlue } from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import Link from 'next/link';
import { useActionState, useMemo, useState } from 'react';

import { saveMethyleneBlueTestAction } from '@/app/actions/aggregate';
import { formatNumber } from '@/components/aggregate-charts';
import { DeviceSelect, type DeviceOptionClient } from '@/components/device-select';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { Alert, Badge, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../aggregate-forms';
import { SaveButtons, today, type AggregateOption } from '../sieve/sieve-form';

const toNum = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

function MbFormInner({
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
  const [state, formAction, pending] = useActionState(async (prev: Parameters<typeof saveMethyleneBlueTestAction>[0], fd: FormData) => {
    const r = await saveMethyleneBlueTestAction(prev, fd);
    if (r.status === 'success') onSaved();
    return r;
  }, initialFormState);
  const t = useT();
  const m = useMessage();
  const locale = useLocale();
  const e = state.fieldErrors ?? {};
  const [aggregateId, setAggregateId] = useState(initialAggregate);
  const [mass, setMass] = useState('');
  const [volume, setVolume] = useState('');
  const aggregate = aggregates.find((a) => a.id === aggregateId) ?? null;

  const result = useMemo(() => {
    const m1 = toNum(mass);
    const v1 = toNum(volume);
    if (m1 === null || v1 === null) return null;
    try {
      return calculateMethyleneBlue({ sampleMassG: m1, dyeVolumeMl: v1 });
    } catch {
      return null;
    }
  }, [mass, volume]);
  const conformity = result && aggregate ? evaluateMethyleneBlue(result.mbValue, aggregate.limits) : null;
  const limit = aggregate ? effectiveMbMax(aggregate.limits) : null;

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="grid gap-6 lg:grid-cols-2" noValidate>
      <div className="space-y-5">
        {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <Field label={t('aggregate.f.aggregate')} name="aggregate_id" error={m(e.aggregate_id)}>
          <select id="aggregate_id" name="aggregate_id" value={aggregateId} onChange={(ev) => setAggregateId(ev.target.value)} className={selectClass}>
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
          <Field label={t('aggregate.f.sampleMass')} name="sample_mass_g" error={m(e.sample_mass_g)} hint={t('aggregate.sampleMassHint')}>
            <Input name="sample_mass_g" inputMode="decimal" value={mass} onChange={(ev) => setMass(ev.target.value)} invalid={Boolean(e.sample_mass_g)} />
          </Field>
          <Field label={t('aggregate.f.dyeVolume')} name="dye_volume_ml" error={m(e.dye_volume_ml)} hint={t('aggregate.dyeVolumeHint')}>
            <Input name="dye_volume_ml" inputMode="decimal" value={volume} onChange={(ev) => setVolume(ev.target.value)} invalid={Boolean(e.dye_volume_ml)} />
          </Field>
        </div>
        <DeviceSelect devices={devices} />
        <Field label={t('aggregate.f.notes')} name="notes" error={m(e.notes)}>
          <Textarea name="notes" rows={2} invalid={Boolean(e.notes)} />
        </Field>
        <SaveButtons pending={pending} />
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-graphite-950 p-6 text-white">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm text-concrete-300">
            <Icons.drop className="text-accent-400" /> {t('aggregate.mbValue')}
          </p>
          {conformity ? (
            <Badge tone={conformity.conformity === 'conforming' ? 'success' : conformity.conformity === 'nonconforming' ? 'danger' : 'neutral'}>
              {t(`aggregate.conformity.${conformity.conformity}` as MessageKey)}
            </Badge>
          ) : null}
        </div>
        <p className="font-display tabular text-6xl font-bold">
          {result ? formatNumber(result.mbValue, locale, 2) : '—'}
          <span className="ml-2 text-xl font-medium text-concrete-300">g/kg</span>
        </p>
        <div className="text-sm text-concrete-300">
          {aggregate ? (
            limit !== null ? (
              t('aggregate.limitIs', { limit: formatNumber(limit, locale, 2) })
            ) : (
              <>
                {t('aggregate.noMbLimit')}{' '}
                <Link href={`/dashboard/aggregate/${aggregate.id}`} className="font-semibold text-accent-400 hover:text-accent-300">
                  {t('aggregate.enterLimits')}
                </Link>
              </>
            )
          ) : (
            t('aggregate.chooseFirst')
          )}
        </div>
        <p className="border-t border-white/10 pt-3 text-xs text-concrete-400">{t('aggregate.mbFormula')}</p>
      </div>
    </form>
  );
}

export function MbForm({ aggregates, initialAggregate, devices }: { aggregates: AggregateOption[]; initialAggregate: string; devices: DeviceOptionClient[] }) {
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState(false);
  const t = useT();
  return (
    <div className="space-y-4">
      {saved ? <Alert tone="success">{t('aggregate.savedNext')}</Alert> : null}
      <MbFormInner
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
