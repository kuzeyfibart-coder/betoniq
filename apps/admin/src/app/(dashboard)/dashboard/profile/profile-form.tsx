'use client';

import { useActionState } from 'react';

import { updateProfileAction } from '@/app/actions/company';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

type Props = { initial: { full_name: string; phone: string; job_title: string } };

export function ProfileForm({ initial }: Props) {
  const [state, formAction] = useActionState(updateProfileAction, initialFormState);
  const err = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ad soyad" name="full_name" error={err.full_name}>
          <Input name="full_name" defaultValue={initial.full_name} autoComplete="name" invalid={Boolean(err.full_name)} />
        </Field>
        <Field label="Unvan" name="job_title" error={err.job_title}>
          <Input name="job_title" defaultValue={initial.job_title} invalid={Boolean(err.job_title)} />
        </Field>
        <Field label="Telefon" name="phone" error={err.phone}>
          <Input name="phone" type="tel" defaultValue={initial.phone} autoComplete="tel" invalid={Boolean(err.phone)} />
        </Field>
      </div>
      <div className="flex justify-end">
        <SubmitButton pendingLabel="Kaydediliyor…">Kaydet</SubmitButton>
      </div>
    </form>
  );
}
