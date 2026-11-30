'use client';

import { useActionState } from 'react';

import { createPlantAction, setPlantActiveAction, updatePlantAction } from '@/app/actions/plants';
import { SubmitButton } from '@/components/submit-button';
import { useMessage, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { Alert, Badge, Field, Input, cx } from '@/components/ui';
import { initialFormState, type FormState } from '@/lib/form-state';

export type PlantView = {
  id: string;
  code: string;
  name: string;
  address: string | null;
  city: string | null;
  district: string | null;
  phone: string | null;
  is_active: boolean;
};

function PlantFields({ plant, state, lockCode }: { plant?: PlantView; state: FormState; lockCode?: boolean }) {
  const e = state.fieldErrors ?? {};
  const t = useT();
  const m = useMessage();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={t('plants.name')} name="name" error={m(e.name)}>
        <Input name="name" defaultValue={plant?.name} required invalid={Boolean(e.name)} />
      </Field>
      <Field label={t('plants.code')} name="code" error={m(e.code)} hint={lockCode ? t('plants.codeLocked') : t('plants.codeHint')}>
        <Input
          name="code"
          defaultValue={plant?.code}
          maxLength={20}
          className="uppercase"
          readOnly={lockCode}
          required
          invalid={Boolean(e.code)}
        />
      </Field>
      <Field label={t('fields.city')} name="city" error={m(e.city)}>
        <Input name="city" defaultValue={plant?.city ?? ''} invalid={Boolean(e.city)} />
      </Field>
      <Field label={t('fields.district')} name="district" error={m(e.district)}>
        <Input name="district" defaultValue={plant?.district ?? ''} invalid={Boolean(e.district)} />
      </Field>
      <Field label={t('fields.address')} name="address" error={m(e.address)}>
        <Input name="address" defaultValue={plant?.address ?? ''} invalid={Boolean(e.address)} />
      </Field>
      <Field label={t('fields.phone')} name="phone" error={m(e.phone)}>
        <Input name="phone" type="tel" defaultValue={plant?.phone ?? ''} invalid={Boolean(e.phone)} />
      </Field>
    </div>
  );
}

export function NewPlantForm() {
  const [state, formAction] = useActionState(createPlantAction, initialFormState);
  const t = useT();
  return (
    <form action={formAction} className="space-y-4" noValidate key={state.status === 'success' ? state.message : 'new'}>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
      <PlantFields state={state} />
      <SubmitButton pendingLabel={t('plants.adding')}>{t('plants.add')}</SubmitButton>
    </form>
  );
}

export function PlantRow({ plant, canManage }: { plant: PlantView; canManage: boolean }) {
  const [editState, editAction] = useActionState(updatePlantAction, initialFormState);
  const [toggleState, toggleAction] = useActionState(setPlantActiveAction, initialFormState);
  const location = [plant.district, plant.city].filter(Boolean).join(', ');
  const t = useT();

  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden="true"
            className={cx(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
              plant.is_active ? 'bg-graphite-900 text-accent-400' : 'bg-concrete-100 text-concrete-400',
            )}
          >
            <Icons.plant />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-graphite-900">
              {plant.name}
              <span className="font-display rounded-md bg-concrete-100 px-2 py-0.5 text-xs font-bold tracking-wide text-graphite-700">
                {plant.code}
              </span>
              {!plant.is_active ? <Badge tone="neutral">{t('plants.archived')}</Badge> : null}
            </p>
            <p className="mt-0.5 text-sm text-concrete-500">{location || t('plants.noLocation')}</p>
          </div>
        </div>
        {canManage ? (
          <form action={toggleAction}>
            <input type="hidden" name="id" value={plant.id} />
            <input type="hidden" name="active" value={plant.is_active ? 'false' : 'true'} />
            <SubmitButton variant="secondary" pendingLabel="…">
              {plant.is_active ? t('plants.archive') : t('plants.reactivate')}
            </SubmitButton>
          </form>
        ) : null}
      </div>
      {toggleState.status === 'error' ? (
        <div className="mt-3">
          <Alert tone="error">{toggleState.message}</Alert>
        </div>
      ) : null}
      {canManage ? (
        <details className="group mt-4 ml-15 rounded-xl border border-concrete-200 bg-concrete-50 px-4 py-2.5 [&[open]]:pb-4">
          <summary className="cursor-pointer list-none text-sm font-semibold text-accent-700 marker:hidden hover:text-accent-600">
            <span className="group-open:hidden">{t('plants.edit')}</span>
            <span className="hidden group-open:inline">{t('common.close')}</span>
          </summary>
          <form action={editAction} className="mt-4 space-y-4" noValidate>
            <input type="hidden" name="id" value={plant.id} />
            {editState.status === 'error' && editState.message ? <Alert tone="error">{editState.message}</Alert> : null}
            {editState.status === 'success' ? <Alert tone="success">{editState.message}</Alert> : null}
            <PlantFields plant={plant} state={editState} lockCode />
            <SubmitButton pendingLabel={t('common.saving')}>{t('common.save')}</SubmitButton>
          </form>
        </details>
      ) : null}
    </li>
  );
}
