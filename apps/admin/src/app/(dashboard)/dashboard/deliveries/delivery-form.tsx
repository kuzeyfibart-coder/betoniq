'use client';

import { useActionState, useRef, useState } from 'react';

import { createDeliveryAction } from '@/app/actions/production';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState, type FormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../aggregate/aggregate-forms';

type Customer = { id: string; name: string; projects: { id: string; name: string }[] };
type Recipe = { id: string; code: string; concrete_class: string; consistency_class: string | null };

export function DeliveryForm({
  plants,
  customers,
  recipes,
  now,
}: {
  plants: { id: string; name: string }[];
  customers: Customer[];
  recipes: Recipe[];
  now: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const r = await createDeliveryAction(prev, fd);
    if (r.status === 'success') ref.current?.reset();
    return r;
  }, initialFormState);
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  const [customerId, setCustomerId] = useState('');
  const [recipeId, setRecipeId] = useState('');
  const projects = customers.find((c) => c.id === customerId)?.projects ?? [];
  const recipe = recipes.find((r) => r.id === recipeId);

  return (
    <form ref={ref} onSubmit={keepValuesOnSubmit(action)} className="space-y-4" noValidate autoComplete="off">
      {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}
      {Object.keys(e).length && !state.message ? <Alert tone="error">{t('aggregate.fixErrors')}</Alert> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('production.f.deliveryNo')} name="delivery_no" error={m(e.delivery_no)}>
          <Input autoComplete="off" name="delivery_no" invalid={Boolean(e.delivery_no)} />
        </Field>
        <Field label={t('aggregate.f.plant')} name="plant_id" error={m(e.plant_id)}>
          <select id="plant_id" name="plant_id" defaultValue={plants[0]?.id ?? ''} className={selectClass}>
            {plants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('production.f.departed')} name="departed_at" error={m(e.departed_at)}>
          <Input name="departed_at" type="datetime-local" defaultValue={now} invalid={Boolean(e.departed_at)} />
        </Field>
        <Field label={t('samples.f.truckArrival')} name="arrival_time" error={m(e.arrival_time)}>
          <Input name="arrival_time" type="time" invalid={Boolean(e.arrival_time)} />
        </Field>
        <Field label={t('samples.f.customer')} name="customer_id" error={m(e.customer_id)}>
          <select id="customer_id" name="customer_id" value={customerId} onChange={(ev) => setCustomerId(ev.target.value)} className={selectClass}>
            <option value="">—</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('samples.f.site')} name="project_id">
          <select id="project_id" name="project_id" defaultValue="" className={selectClass} disabled={!projects.length}>
            <option value="">—</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('production.f.recipe')} name="recipe_id">
          <select id="recipe_id" name="recipe_id" value={recipeId} onChange={(ev) => setRecipeId(ev.target.value)} className={selectClass}>
            <option value="">—</option>
            {recipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.code} · {r.concrete_class} {r.consistency_class ?? ''}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('samples.f.concreteClass')} name="cls_view" hint={recipe ? t('production.fromRecipe') : undefined}>
          <Input id="cls_view" readOnly value={recipe ? `${recipe.concrete_class} ${recipe.consistency_class ?? ''}` : '—'} />
        </Field>
        <Field label={t('samples.f.truckPlate')} name="truck_plate" error={m(e.truck_plate)}>
          <Input autoComplete="off" name="truck_plate" className="uppercase" placeholder="33 ABC 123" />
        </Field>
        <Field label={t('production.f.driver')} name="driver_name">
          <Input autoComplete="off" name="driver_name" />
        </Field>
        <Field label={`${t('production.f.quantity')} (m³)`} name="quantity_m3" error={m(e.quantity_m3)}>
          <Input autoComplete="off" name="quantity_m3" inputMode="decimal" invalid={Boolean(e.quantity_m3)} />
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-graphite-800">
          <input type="checkbox" name="pump_used" className="h-4 w-4 rounded border-concrete-300" /> {t('production.f.pump')}
        </label>
      </div>
      {customers.length === 0 ? <Alert tone="info">{t('production.needCustomer')}</Alert> : null}
      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {t('production.addDelivery')}
      </SubmitButton>
    </form>
  );
}
