'use client';

import { cementSuggestions } from '@betoniq/calculations';
import { useActionState, useState } from 'react';

import { saveRecipeAction, setRecipeActiveAction } from '@/app/actions/production';
import { formatNumber } from '@/components/aggregate-charts';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../aggregate/aggregate-forms';
import { CONCRETE_CLASS_OPTIONS, CONSISTENCY_OPTIONS } from '../samples/new/sample-form';

export type RecipeValue = {
  id: string;
  code: string;
  name: string | null;
  concrete_class: string;
  consistency_class: string | null;
  exposure_class: string | null;
  dmax_mm: number | null;
  cement_type: string | null;
  cement_kg: number | null;
  water_kg: number | null;
  mineral_admixture: string | null;
  mineral_admixture_kg: number | null;
  chemical_admixture: string | null;
  chemical_admixture_kg: number | null;
  aggregates: { aggregate_id: string; kg: number }[];
  notes: string | null;
  is_active: boolean;
};

const num = (v: string) => {
  const s = v.trim().replace(',', '.');
  const n = Number(s);
  return s && Number.isFinite(n) ? n : null;
};

export function RecipeForm({ value, aggregates }: { value?: RecipeValue; aggregates: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState(saveRecipeAction, initialFormState);
  const t = useT();
  const m = useMessage();
  const locale = useLocale();
  const e = state.fieldErrors ?? {};
  const s = (v: number | null | undefined) => (v == null ? '' : String(v).replace('.', locale === 'en' ? '.' : ','));
  const [cement, setCement] = useState(s(value?.cement_kg));
  const [water, setWater] = useState(s(value?.water_kg));
  const [mineral, setMineral] = useState(s(value?.mineral_admixture_kg));
  const [rows, setRows] = useState<{ key: number; id: string; kg: string }[]>(
    value?.aggregates.length ? value.aggregates.map((a, i) => ({ key: i, id: a.aggregate_id, kg: s(a.kg) })) : [{ key: 0, id: '', kg: '' }],
  );
  const c = num(cement);
  const w = num(water);
  const binder = (c ?? 0) + (num(mineral) ?? 0);
  const wc = c && w !== null ? w / c : null;
  const wb = binder && w !== null ? w / binder : null;
  const aggTotal = rows.reduce((sum, r) => sum + (num(r.kg) ?? 0), 0);

  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="space-y-4" noValidate autoComplete="off">
      {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}
      {value ? <input type="hidden" name="id" value={value.id} /> : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('production.f.recipeCode')} name="code" error={m(e.code)}>
          <Input autoComplete="off" name="code" defaultValue={value?.code} placeholder="R-C30-S4" invalid={Boolean(e.code)} />
        </Field>
        <Field label={t('samples.f.concreteClass')} name="concrete_class" error={m(e.concrete_class)}>
          <select id="concrete_class" name="concrete_class" defaultValue={value?.concrete_class ?? 'C30/37'} className={selectClass}>
            {CONCRETE_CLASS_OPTIONS.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('samples.f.consistency')} name="consistency_class">
          <select id="consistency_class" name="consistency_class" defaultValue={value?.consistency_class ?? 'S4'} className={selectClass}>
            <option value="">—</option>
            {CONSISTENCY_OPTIONS.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('production.f.recipeName')} name="name">
          <Input autoComplete="off" name="name" defaultValue={value?.name ?? ''} />
        </Field>
        <Field label={t('production.f.exposure')} name="exposure_class">
          <Input autoComplete="off" name="exposure_class" defaultValue={value?.exposure_class ?? ''} placeholder="XC3" />
        </Field>
        <Field label={t('production.f.dmax')} name="dmax_mm" error={m(e.dmax_mm)}>
          <Input autoComplete="off" name="dmax_mm" inputMode="decimal" defaultValue={s(value?.dmax_mm)} placeholder="22,4" invalid={Boolean(e.dmax_mm)} />
        </Field>
      </div>

      <p className="text-sm font-semibold text-ink">{t('production.perM3')}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('production.f.cementType')} name="cement_type">
          <Input autoComplete="off" name="cement_type" list="cement-types" defaultValue={value?.cement_type ?? ''} placeholder="CEM I 42,5 R" />
          <datalist id="cement-types">
            {cementSuggestions().map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label={`${t('production.f.cement')} (kg)`} name="cement_kg" error={m(e.cement_kg)}>
          <Input autoComplete="off" name="cement_kg" inputMode="decimal" value={cement} onChange={(ev) => setCement(ev.target.value)} invalid={Boolean(e.cement_kg)} />
        </Field>
        <Field label={`${t('production.f.water')} (kg)`} name="water_kg" error={m(e.water_kg)}>
          <Input autoComplete="off" name="water_kg" inputMode="decimal" value={water} onChange={(ev) => setWater(ev.target.value)} invalid={Boolean(e.water_kg)} />
        </Field>
        <Field label={t('production.f.mineral')} name="mineral_admixture">
          <Input autoComplete="off" name="mineral_admixture" defaultValue={value?.mineral_admixture ?? ''} placeholder={t('production.mineralPlaceholder')} />
        </Field>
        <Field label={`${t('production.f.mineralKg')} (kg)`} name="mineral_admixture_kg">
          <Input autoComplete="off" name="mineral_admixture_kg" inputMode="decimal" value={mineral} onChange={(ev) => setMineral(ev.target.value)} />
        </Field>
        <div />
        <Field label={t('production.f.chemical')} name="chemical_admixture">
          <Input autoComplete="off" name="chemical_admixture" defaultValue={value?.chemical_admixture ?? ''} />
        </Field>
        <Field label={`${t('production.f.chemicalKg')} (kg)`} name="chemical_admixture_kg">
          <Input autoComplete="off" name="chemical_admixture_kg" inputMode="decimal" defaultValue={s(value?.chemical_admixture_kg)} />
        </Field>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-ink">{t('production.aggregatesTitle')}</p>
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.key} className="flex items-center gap-2">
              <select
                name="agg_id"
                aria-label={t('aggregate.f.aggregate')}
                value={r.id}
                onChange={(ev) => setRows((p) => p.map((x) => (x.key === r.key ? { ...x, id: ev.target.value } : x)))}
                className={selectClass}
              >
                <option value="">—</option>
                {aggregates.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
              <Input
                name="agg_kg"
                aria-label="kg"
                inputMode="decimal"
                value={r.kg}
                placeholder="kg"
                onChange={(ev) => setRows((p) => p.map((x) => (x.key === r.key ? { ...x, kg: ev.target.value } : x)))}
                className="w-28"
              />
              <button
                type="button"
                aria-label={t('samples.removeRow')}
                onClick={() => setRows((p) => (p.length > 1 ? p.filter((x) => x.key !== r.key) : p))}
                className="rounded p-2 text-ink-muted hover:bg-surface-hover"
              >
                <Icons.close width={14} height={14} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setRows((p) => [...p, { key: Date.now(), id: '', kg: '' }])}
            className="inline-flex items-center gap-1 text-sm font-semibold text-link hover:text-accent-400"
          >
            <Icons.plus width={14} height={14} /> {t('samples.addRow')}
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-3 rounded-xl bg-surface-alt p-3 text-sm">
        <div>
          <dt className="text-xs text-ink-soft">{t('production.wc')}</dt>
          <dd className="font-display tabular text-lg font-bold">{wc !== null ? formatNumber(wc, locale, 2) : '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-soft">{t('production.wb')}</dt>
          <dd className="font-display tabular text-lg font-bold">{wb !== null ? formatNumber(wb, locale, 2) : '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-soft">{t('production.aggTotal')}</dt>
          <dd className="font-display tabular text-lg font-bold">{aggTotal ? `${formatNumber(aggTotal, locale, 0)} kg` : '—'}</dd>
        </div>
      </dl>

      <Field label={t('aggregate.f.notes')} name="notes">
        <Textarea name="notes" rows={2} defaultValue={value?.notes ?? ''} />
      </Field>
      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {value ? t('common.save') : t('production.addRecipe')}
      </SubmitButton>
    </form>
  );
}

export function RecipeActiveButton({ id, active }: { id: string; active: boolean }) {
  const [, action] = useActionState(setRecipeActiveAction, initialFormState);
  const t = useT();
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={active ? 'false' : 'true'} />
      <SubmitButton variant="ghost" pendingLabel="…" className="h-8 px-2 text-xs">
        {active ? t('aggregate.archive') : t('aggregate.reactivate')}
      </SubmitButton>
    </form>
  );
}
