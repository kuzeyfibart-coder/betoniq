'use client';

import { defaultSieveSet, type AggregateLimits } from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import { useActionState } from 'react';

import { createAggregateAction, saveLimitsAction, setAggregateActiveAction, updateAggregateAction } from '@/app/actions/aggregate';
import { formatNumber, formatSize } from '@/components/aggregate-charts';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input, Textarea, cx } from '@/components/ui';
import { initialFormState, type FormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

export const AGGREGATE_TYPE_KEYS = ['natural_sand', 'crushed_sand', 'crushed_stone', 'gravel', 'filler', 'other'] as const;

export type AggregateFormValue = {
  id: string;
  name: string;
  supplier_name: string | null;
  quarry_location: string | null;
  material_type: string;
  size_fraction: string | null;
  plant_id: string | null;
  is_active: boolean;
  limits: AggregateLimits;
  test_interval_days: number | null;
  notes: string | null;
};

export type PlantOption = { id: string; name: string };

export const selectClass =
  'block h-10 w-full rounded-md border border-concrete-300 bg-white px-3 text-sm text-graphite-900 shadow-sm focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/30';

function fraction(value: string | null): { lower: string; upper: string } {
  const m = value ? /^([0-9.]+)-([0-9.]+)$/.exec(value) : null;
  return { lower: m?.[1] ?? '', upper: m?.[2] ?? '' };
}

function AggregateFields({ value, state, plants }: { value?: AggregateFormValue; state: FormState; plants: PlantOption[] }) {
  const e = state.fieldErrors ?? {};
  const t = useT();
  const m = useMessage();
  const f = fraction(value?.size_fraction ?? null);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label={t('aggregate.f.name')} name="name" error={m(e.name)} hint={t('aggregate.nameHint')}>
          <Input name="name" defaultValue={value?.name} required invalid={Boolean(e.name)} />
        </Field>
      </div>
      <Field label={t('aggregate.f.type')} name="material_type" error={m(e.material_type)}>
        <select id="material_type" name="material_type" defaultValue={value?.material_type ?? 'crushed_sand'} className={selectClass}>
          {AGGREGATE_TYPE_KEYS.map((k) => (
            <option key={k} value={k}>
              {t(`aggregate.types.${k}` as MessageKey)}
            </option>
          ))}
        </select>
      </Field>
      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-graphite-800">{t('aggregate.f.fraction')}</span>
        <div className="flex items-center gap-2">
          <Input name="size_lower" aria-label={t('aggregate.f.sizeLower')} inputMode="decimal" defaultValue={f.lower} placeholder="0" invalid={Boolean(e.size_lower)} />
          <span className="text-concrete-400">/</span>
          <Input name="size_upper" aria-label={t('aggregate.f.sizeUpper')} inputMode="decimal" defaultValue={f.upper} placeholder="4" invalid={Boolean(e.size_upper)} />
          <span className="text-sm text-concrete-500">mm</span>
        </div>
        {e.size_upper || e.size_lower ? (
          <p className="text-xs font-medium text-red-600">{m(e.size_upper ?? e.size_lower)}</p>
        ) : (
          <p className="text-xs text-concrete-500">{t('aggregate.fractionHint')}</p>
        )}
      </div>
      <Field label={t('aggregate.f.supplier')} name="supplier_name" error={m(e.supplier_name)}>
        <Input name="supplier_name" defaultValue={value?.supplier_name ?? ''} invalid={Boolean(e.supplier_name)} />
      </Field>
      <Field label={t('aggregate.f.quarry')} name="quarry_location" error={m(e.quarry_location)}>
        <Input name="quarry_location" defaultValue={value?.quarry_location ?? ''} invalid={Boolean(e.quarry_location)} />
      </Field>
      <Field label={t('aggregate.f.plant')} name="plant_id" error={m(e.plant_id)}>
        <select id="plant_id" name="plant_id" defaultValue={value?.plant_id ?? ''} className={selectClass}>
          <option value="">{t('aggregate.allPlants')}</option>
          {plants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('aggregate.f.interval')} name="test_interval_days" error={m(e.test_interval_days)} hint={t('aggregate.intervalHint')}>
        <Input
          name="test_interval_days"
          inputMode="numeric"
          defaultValue={value?.test_interval_days ?? ''}
          placeholder="7"
          invalid={Boolean(e.test_interval_days)}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field label={t('aggregate.f.notes')} name="notes" error={m(e.notes)}>
          <Textarea name="notes" rows={2} defaultValue={value?.notes ?? ''} invalid={Boolean(e.notes)} />
        </Field>
      </div>
    </div>
  );
}

export function NewAggregateForm({ plants }: { plants: PlantOption[] }) {
  const [state, formAction, pending] = useActionState(createAggregateAction, initialFormState);
  const t = useT();
  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4" noValidate key={state.status === 'success' ? state.message : 'new'}>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
      <AggregateFields state={state} plants={plants} />
      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>{t('aggregate.add')}</SubmitButton>
    </form>
  );
}

export function EditAggregateForm({ value, plants }: { value: AggregateFormValue; plants: PlantOption[] }) {
  const [state, formAction, pending] = useActionState(updateAggregateAction, initialFormState);
  const [toggleState, toggleAction] = useActionState(setAggregateActiveAction, initialFormState);
  const t = useT();
  return (
    <div className="space-y-4">
      <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4" noValidate>
        {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
        <input type="hidden" name="id" value={value.id} />
        <AggregateFields value={value} state={state} plants={plants} />
        <SubmitButton pending={pending} pendingLabel={t('common.saving')}>{t('common.save')}</SubmitButton>
      </form>
      <form action={toggleAction} className="border-t border-concrete-200 pt-4">
        {toggleState.status === 'error' ? <Alert tone="error">{toggleState.message}</Alert> : null}
        <input type="hidden" name="id" value={value.id} />
        <input type="hidden" name="active" value={value.is_active ? 'false' : 'true'} />
        <SubmitButton variant="secondary" pendingLabel="…">
          {value.is_active ? t('aggregate.archive') : t('aggregate.reactivate')}
        </SubmitButton>
      </form>
    </div>
  );
}

/** Limits from the supplier declaration / own specification, per sieve. */
export function LimitsForm({ value, readOnly }: { value: AggregateFormValue; readOnly: boolean }) {
  const [state, formAction, pending] = useActionState(saveLimitsAction, initialFormState);
  const t = useT();
  const locale = useLocale();
  const upper = fraction(value.size_fraction).upper;
  const existing = new Map((value.limits.sieve ?? []).map((l) => [l.sizeMm, l]));
  const sizes = [...new Set([...defaultSieveSet(upper ? Number(upper) : null), ...existing.keys()])].sort((a, b) => b - a);
  const num = (v: number | null | undefined) => (v === null || v === undefined ? '' : formatNumber(v, locale, 2));

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4" noValidate>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
      <input type="hidden" name="id" value={value.id} />
      <p className="text-sm text-concrete-500">{t('aggregate.limitsIntro')}</p>
      <div className="overflow-hidden rounded-xl border border-concrete-200">
        <table className="w-full text-sm">
          <thead className="bg-concrete-50 text-left text-xs text-concrete-500">
            <tr>
              <th className="px-3 py-2 font-medium">{t('aggregate.sieveMm')}</th>
              <th className="px-3 py-2 font-medium">{t('aggregate.minPassing')}</th>
              <th className="px-3 py-2 font-medium">{t('aggregate.maxPassing')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-concrete-200">
            {sizes.map((size) => {
              const l = existing.get(size);
              return (
                <tr key={size}>
                  <td className="font-display tabular px-3 py-1.5 font-semibold text-graphite-800">
                    {formatSize(size, locale)}
                    <input type="hidden" name="limit_size" value={size} />
                  </td>
                  <td className="px-3 py-1.5">
                    <Input
                      name="limit_min"
                      id={`limit_min_${size}`}
                      aria-label={`${formatSize(size, locale)} mm ${t('aggregate.minPassing')}`}
                      inputMode="decimal"
                      defaultValue={num(l?.minPassingPct)}
                      disabled={readOnly}
                      className="h-8"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <Input
                      name="limit_max"
                      id={`limit_max_${size}`}
                      aria-label={`${formatSize(size, locale)} mm ${t('aggregate.maxPassing')}`}
                      inputMode="decimal"
                      defaultValue={num(l?.maxPassingPct)}
                      disabled={readOnly}
                      className="h-8"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('aggregate.f.maxFines')} name="max_fines">
          <Input name="max_fines" inputMode="decimal" defaultValue={num(value.limits.maxFinesPct)} disabled={readOnly} />
        </Field>
        <Field label={t('aggregate.f.maxMb')} name="max_mb">
          <Input name="max_mb" inputMode="decimal" defaultValue={num(value.limits.maxMbValue)} disabled={readOnly} />
        </Field>
      </div>
      {readOnly ? null : (
        <SubmitButton pending={pending} pendingLabel={t('common.saving')} className={cx('w-full sm:w-auto')}>
          {t('aggregate.saveLimits')}
        </SubmitButton>
      )}
    </form>
  );
}
