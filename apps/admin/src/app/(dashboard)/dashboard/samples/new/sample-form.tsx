'use client';

import type { MessageKey } from '@betoniq/shared';
import { useActionState, useState } from 'react';

import { createSampleAction } from '@/app/actions/samples';
import { useMessage, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Card, CardHeader, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../../aggregate/aggregate-forms';

export const CONCRETE_CLASS_OPTIONS = [
  'C8/10', 'C12/15', 'C16/20', 'C20/25', 'C25/30', 'C30/37', 'C35/45', 'C40/50', 'C45/55', 'C50/60', 'C55/67', 'C60/75',
];
export const CONSISTENCY_OPTIONS = [
  { value: 'S1', label: 'S1 (10–40 mm)' },
  { value: 'S2', label: 'S2 (50–90 mm)' },
  { value: 'S3', label: 'S3 (100–150 mm)' },
  { value: 'S4', label: 'S4 (160–210 mm)' },
  { value: 'S5', label: 'S5 (≥ 220 mm)' },
];
export const SPECIMEN_TYPES = ['cube_150', 'cube_100', 'cylinder_150x300', 'cylinder_100x200'] as const;
const CURING = ['water_tank', 'moist_room', 'field', 'other'] as const;

type PlanRow = { key: number; count: string; type: string; age: string; curing: string };

export function FreshFields({ errors }: { errors: Record<string, string> }) {
  const t = useT();
  const m = useMessage();
  const f = (name: string, label: MessageKey, unit: string) => (
    <Field label={`${t(label)} (${unit})`} name={name} error={m(errors[name])}>
      <Input autoComplete="off" name={name} inputMode="decimal" invalid={Boolean(errors[name])} />
    </Field>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {f('slump_mm', 'samples.f.slump', 'mm')}
      {f('concrete_temp_c', 'samples.f.concreteTemp', '°C')}
      {f('ambient_temp_c', 'samples.f.ambientTemp', '°C')}
      {f('air_content_pct', 'samples.f.air', '%')}
      {f('fresh_density', 'samples.f.freshDensity', 'kg/m³')}
    </div>
  );
}

export function SampleForm({
  plants,
  now,
  defaultPlant,
  customers,
  recipes,
}: {
  plants: { id: string; name: string }[];
  now: string;
  defaultPlant: string;
  customers: { name: string; sites: string[] }[];
  recipes: { id: string; code: string; concrete_class: string; consistency_class: string | null }[];
}) {
  const [state, formAction, pending] = useActionState(createSampleAction, initialFormState);
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  const [customer, setCustomer] = useState('');
  const [recipeId, setRecipeId] = useState('');
  const [cls, setCls] = useState('C30/37');
  const [consistency, setConsistency] = useState('S4');
  const norm = (s: string) => s.trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
  const sites = customers.find((c) => norm(c.name) === norm(customer))?.sites ?? [];
  const [plan, setPlan] = useState<PlanRow[]>([
    { key: 1, count: '3', type: 'cube_150', age: '7', curing: 'water_tank' },
    { key: 2, count: '3', type: 'cube_150', age: '28', curing: 'water_tank' },
  ]);
  const update = (key: number, patch: Partial<PlanRow>) => setPlan((p) => p.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const total = plan.reduce((s, r) => s + (Number(r.count) || 0), 0);

  function chooseRecipe(id: string) {
    setRecipeId(id);
    const r = recipes.find((x) => x.id === id);
    if (r) {
      setCls(r.concrete_class);
      if (r.consistency_class) setConsistency(r.consistency_class);
    }
  }

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-6" noValidate autoComplete="off">
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}

      <Card>
        <CardHeader title={t('samples.deliveryTitle')} description={t('samples.deliveryIntro')} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('samples.f.deliveryNote')} name="delivery_note_no" error={m(e.delivery_note_no)}>
            <Input autoComplete="off" name="delivery_note_no" invalid={Boolean(e.delivery_note_no)} />
          </Field>
          <Field label={t('samples.f.truckPlate')} name="truck_plate" error={m(e.truck_plate)}>
            <Input autoComplete="off" name="truck_plate" className="uppercase" placeholder="33 ABC 123" invalid={Boolean(e.truck_plate)} />
          </Field>
          <Field label={t('samples.f.truckTime')} name="truck_departure_time" error={m(e.truck_departure_time)} hint={t('samples.truckTimeHint')}>
            <Input autoComplete="off" name="truck_departure_time" type="time" invalid={Boolean(e.truck_departure_time)} />
          </Field>
          <Field label={t('samples.f.truckArrival')} name="truck_arrival_time" error={m(e.truck_arrival_time)}>
            <Input autoComplete="off" name="truck_arrival_time" type="time" invalid={Boolean(e.truck_arrival_time)} />
          </Field>
          <Field label={t('samples.f.customer')} name="customer_name" error={m(e.customer_name)} hint={t('samples.customerHint')}>
            <Input autoComplete="off" name="customer_name" list="customer-list" value={customer} onChange={(ev) => setCustomer(ev.target.value)} invalid={Boolean(e.customer_name)} />
          </Field>
          <datalist id="customer-list">
            {customers.map((c) => (
              <option key={c.name} value={c.name} />
            ))}
          </datalist>
          <Field label={t('samples.f.site')} name="site_name" error={m(e.site_name)}>
            <Input autoComplete="off" name="site_name" list="site-list" invalid={Boolean(e.site_name)} />
          </Field>
          <datalist id="site-list">
            {sites.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <Field label={t('production.f.recipe')} name="recipe_id">
            <select id="recipe_id" name="recipe_id" value={recipeId} onChange={(ev) => chooseRecipe(ev.target.value)} className={selectClass}>
              <option value="">—</option>
              {recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.concrete_class} {r.consistency_class ?? ''}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title={t('samples.sectionSample')} description={t('samples.sectionSampleIntro')} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t('samples.f.sampledAt')} name="sampled_at" error={m(e.sampled_at)}>
            <Input autoComplete="off" name="sampled_at" type="datetime-local" defaultValue={now} invalid={Boolean(e.sampled_at)} />
          </Field>
          <Field label={t('aggregate.f.plant')} name="plant_id" error={m(e.plant_id)}>
            <select id="plant_id" name="plant_id" defaultValue={defaultPlant} className={selectClass}>
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('samples.f.concreteClass')} name="concrete_class" error={m(e.concrete_class)}>
            <select id="concrete_class" name="concrete_class" value={cls} onChange={(ev) => setCls(ev.target.value)} className={selectClass}>
              <option value="">—</option>
              {CONCRETE_CLASS_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('samples.f.consistency')} name="consistency_class" error={m(e.consistency_class)} hint={t('samples.consistencyHint')}>
            <select id="consistency_class" name="consistency_class" value={consistency} onChange={(ev) => setConsistency(ev.target.value)} className={selectClass}>
              <option value="">—</option>
              {CONSISTENCY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('samples.f.element')} name="structural_element" error={m(e.structural_element)} hint={t('samples.elementHint')}>
            <Input autoComplete="off" name="structural_element" invalid={Boolean(e.structural_element)} />
          </Field>
          <Field label={t('samples.f.location')} name="sampling_location" error={m(e.sampling_location)} hint={t('samples.locationHint')}>
            <Input autoComplete="off" name="sampling_location" invalid={Boolean(e.sampling_location)} />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title={t('samples.sectionFresh')} description={t('samples.sectionFreshIntro')} />
        <FreshFields errors={e} />
      </Card>

      <Card>
        <CardHeader title={t('samples.sectionPlan')} description={t('samples.sectionPlanIntro', { count: total })} />
        <div className="space-y-3">
          {plan.map((r) => (
            <div key={r.key} className="grid grid-cols-2 gap-3 rounded-xl border border-concrete-200 p-3 sm:grid-cols-[90px_1fr_120px_1fr_auto] sm:items-end">
              <Field label={t('samples.f.count')} name={`plan_count_${r.key}`}>
                <Input autoComplete="off" id={`plan_count_${r.key}`} name="plan_count" inputMode="numeric" value={r.count} onChange={(ev) => update(r.key, { count: ev.target.value })} />
              </Field>
              <Field label={t('samples.f.specimenType')} name={`plan_type_${r.key}`}>
                <select id={`plan_type_${r.key}`} name="plan_type" value={r.type} onChange={(ev) => update(r.key, { type: ev.target.value })} className={selectClass}>
                  {SPECIMEN_TYPES.map((s) => (
                    <option key={s} value={s}>
                      {t(`samples.types.${s}` as MessageKey)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('samples.f.age')} name={`plan_age_${r.key}`}>
                <Input autoComplete="off" id={`plan_age_${r.key}`} name="plan_age" inputMode="numeric" value={r.age} onChange={(ev) => update(r.key, { age: ev.target.value })} />
              </Field>
              <Field label={t('samples.f.curing')} name={`plan_curing_${r.key}`}>
                <select id={`plan_curing_${r.key}`} name="plan_curing" value={r.curing} onChange={(ev) => update(r.key, { curing: ev.target.value })} className={selectClass}>
                  {CURING.map((c) => (
                    <option key={c} value={c}>
                      {t(`samples.curing.${c}` as MessageKey)}
                    </option>
                  ))}
                </select>
              </Field>
              <button
                type="button"
                aria-label={t('samples.removeRow')}
                disabled={plan.length === 1}
                onClick={() => setPlan((p) => p.filter((x) => x.key !== r.key))}
                className="h-10 rounded-md px-2 text-concrete-400 hover:bg-concrete-100 hover:text-graphite-700 disabled:opacity-30"
              >
                <Icons.close width={16} height={16} />
              </button>
            </div>
          ))}
          {e.specimens ? <p className="text-xs font-medium text-red-600">{m(e.specimens)}</p> : null}
          <button
            type="button"
            onClick={() => setPlan((p) => [...p, { key: Date.now(), count: '3', type: p.at(-1)?.type ?? 'cube_150', age: '3', curing: 'water_tank' }])}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-700 hover:text-accent-600"
          >
            <Icons.plus width={16} height={16} /> {t('samples.addRow')}
          </button>
        </div>
      </Card>

      <Card>
        <Field label={t('aggregate.f.notes')} name="notes" error={m(e.notes)}>
          <Textarea name="notes" rows={2} invalid={Boolean(e.notes)} />
        </Field>
      </Card>

      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {t('samples.save')}
      </SubmitButton>
    </form>
  );
}
