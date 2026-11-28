'use client';

import { useActionState } from 'react';

import { createPlantAction, setPlantActiveAction, updatePlantAction } from '@/app/actions/plants';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Badge, Field, Input } from '@/components/ui';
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
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Tesis adı" name="name" error={e.name}>
        <Input name="name" defaultValue={plant?.name} required invalid={Boolean(e.name)} />
      </Field>
      <Field label="Tesis kodu" name="code" error={e.code} hint={lockCode ? 'Kod değiştirilemez.' : 'Sonradan değiştirilemez.'}>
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
      <Field label="İl" name="city" error={e.city}>
        <Input name="city" defaultValue={plant?.city ?? ''} invalid={Boolean(e.city)} />
      </Field>
      <Field label="İlçe" name="district" error={e.district}>
        <Input name="district" defaultValue={plant?.district ?? ''} invalid={Boolean(e.district)} />
      </Field>
      <Field label="Adres" name="address" error={e.address}>
        <Input name="address" defaultValue={plant?.address ?? ''} invalid={Boolean(e.address)} />
      </Field>
      <Field label="Telefon" name="phone" error={e.phone}>
        <Input name="phone" type="tel" defaultValue={plant?.phone ?? ''} invalid={Boolean(e.phone)} />
      </Field>
    </div>
  );
}

export function NewPlantForm() {
  const [state, formAction] = useActionState(createPlantAction, initialFormState);
  return (
    <form action={formAction} className="space-y-4" noValidate key={state.status === 'success' ? state.message : 'new'}>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
      <PlantFields state={state} />
      <SubmitButton pendingLabel="Ekleniyor…">Tesis ekle</SubmitButton>
    </form>
  );
}

export function PlantRow({ plant, canManage }: { plant: PlantView; canManage: boolean }) {
  const [editState, editAction] = useActionState(updatePlantAction, initialFormState);
  const [toggleState, toggleAction] = useActionState(setPlantActiveAction, initialFormState);
  const location = [plant.district, plant.city].filter(Boolean).join(', ');

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-semibold text-graphite-900">
            {plant.name}
            <code className="rounded bg-concrete-100 px-1.5 py-0.5 text-xs font-medium text-concrete-500">{plant.code}</code>
            {!plant.is_active ? <Badge tone="neutral">Arşivde</Badge> : null}
          </p>
          <p className="text-sm text-concrete-500">{location || 'Konum girilmemiş'}</p>
        </div>
        {canManage ? (
          <form action={toggleAction}>
            <input type="hidden" name="id" value={plant.id} />
            <input type="hidden" name="active" value={plant.is_active ? 'false' : 'true'} />
            <SubmitButton variant="secondary" pendingLabel="…">
              {plant.is_active ? 'Arşivle' : 'Yeniden etkinleştir'}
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
        <details className="mt-3 rounded-md border border-concrete-200 bg-concrete-50 px-4 py-2 [&[open]]:pb-4">
          <summary className="cursor-pointer text-sm font-medium text-graphite-700">Düzenle</summary>
          <form action={editAction} className="mt-4 space-y-4" noValidate>
            <input type="hidden" name="id" value={plant.id} />
            {editState.status === 'error' && editState.message ? <Alert tone="error">{editState.message}</Alert> : null}
            {editState.status === 'success' ? <Alert tone="success">{editState.message}</Alert> : null}
            <PlantFields plant={plant} state={editState} lockCode />
            <SubmitButton pendingLabel="Kaydediliyor…">Kaydet</SubmitButton>
          </form>
        </details>
      ) : null}
    </li>
  );
}
