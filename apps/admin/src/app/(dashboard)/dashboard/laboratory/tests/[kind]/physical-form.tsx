'use client';

import { useActionState, useMemo, useState } from 'react';

import { savePhysicalTestAction } from '@/app/actions/aggregate';
import { formatNumber } from '@/components/aggregate-charts';
import { DeviceSelect, type DeviceOptionClient } from '@/components/device-select';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { Alert, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';
import { PHYSICAL_SPECS, type PhysicalSlug } from '@/lib/physical-tests';

import { selectClass } from '../../../aggregate/aggregate-forms';
import { SaveButtons, today, type AggregateOption } from '../../../aggregate/sieve/sieve-form';

const toNum = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

function PhysicalFormInner({
  slug,
  aggregates,
  devices,
  initialAggregate,
  onSaved,
}: {
  slug: PhysicalSlug;
  aggregates: AggregateOption[];
  devices: DeviceOptionClient[];
  initialAggregate: string;
  onSaved: () => void;
}) {
  const spec = PHYSICAL_SPECS[slug];
  const [state, formAction, pending] = useActionState(async (prev: Parameters<typeof savePhysicalTestAction>[0], fd: FormData) => {
    const r = await savePhysicalTestAction(prev, fd);
    if (r.status === 'success') onSaved();
    return r;
  }, initialFormState);
  const t = useT();
  const m = useMessage();
  const locale = useLocale();
  const e = state.fieldErrors ?? {};
  const [aggregateId, setAggregateId] = useState(initialAggregate);
  const [values, setValues] = useState<Record<string, string>>({});

  // Live preview with the same function the server uses to store the result.
  const computed = useMemo(() => {
    const nums: Record<string, number | null> = {};
    for (const f of spec.fields) {
      const n = toNum(values[f.key] ?? '');
      if (n === null && !f.optional) return null;
      nums[f.key] = n;
    }
    try {
      return spec.compute(nums);
    } catch {
      return null;
    }
  }, [spec, values]);
  const main = computed?.outputs.find((o) => o.main);

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="grid gap-6 lg:grid-cols-2" noValidate autoComplete="off">
      <input type="hidden" name="kind" value={slug} />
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
          {spec.fields.map((f) => (
            <Field key={f.key} label={`${t(f.label)} (${f.unit})`} name={f.key} error={m(e[f.key])} hint={f.hint ? t(f.hint) : undefined}>
              <Input
                name={f.key}
                inputMode="decimal"
                value={values[f.key] ?? ''}
                onChange={(ev) => setValues((s) => ({ ...s, [f.key]: ev.target.value }))}
                invalid={Boolean(e[f.key])}
              />
            </Field>
          ))}
        </div>
        <DeviceSelect devices={devices} />
        <Field label={t('aggregate.f.notes')} name="notes" error={m(e.notes)}>
          <Textarea name="notes" rows={2} invalid={Boolean(e.notes)} />
        </Field>
        <SaveButtons pending={pending} />
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-graphite-950 p-6 text-white">
        <p className="text-sm text-concrete-300">{main ? t(main.label) : t(spec.title)}</p>
        <p className="font-display tabular text-6xl font-bold">
          {main ? formatNumber(main.value, locale, main.decimals) : '—'}
          <span className="ml-2 text-xl font-medium text-concrete-300">{main?.unit ?? ''}</span>
        </p>
        {computed && computed.outputs.length > 1 ? (
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {computed.outputs
              .filter((o) => !o.main)
              .map((o) => (
                <div key={o.key}>
                  <dt className="text-xs text-concrete-400">{t(o.label)}</dt>
                  <dd className="tabular font-semibold">
                    {formatNumber(o.value, locale, o.decimals)} {o.unit}
                  </dd>
                </div>
              ))}
          </dl>
        ) : null}
        <p className="border-t border-white/10 pt-3 text-xs text-concrete-400">{t(spec.formula)}</p>
      </div>
    </form>
  );
}

export function PhysicalForm(props: { slug: PhysicalSlug; aggregates: AggregateOption[]; devices: DeviceOptionClient[]; initialAggregate: string }) {
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState(false);
  const t = useT();
  return (
    <div className="space-y-4">
      {saved ? <Alert tone="success">{t('labTests.savedNext')}</Alert> : null}
      <PhysicalFormInner
        key={round}
        {...props}
        onSaved={() => {
          setSaved(true);
          setRound((r) => r + 1);
        }}
      />
    </div>
  );
}
