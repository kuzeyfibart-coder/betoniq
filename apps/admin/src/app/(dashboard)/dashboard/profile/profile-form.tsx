'use client';

import { useActionState } from 'react';

import { updateProfileAction } from '@/app/actions/company';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

type Props = { initial: { full_name: string; phone: string; job_title: string } };

export function ProfileForm({ initial }: Props) {
  const [state, formAction] = useActionState(updateProfileAction, initialFormState);
  const err = state.fieldErrors ?? {};
  const t = useT();
  const m = useMessage();

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('fields.fullName')} name="full_name" error={m(err.full_name)}>
          <Input name="full_name" defaultValue={initial.full_name} autoComplete="name" invalid={Boolean(err.full_name)} />
        </Field>
        <Field label={t('fields.jobTitle')} name="job_title" error={m(err.job_title)}>
          <Input name="job_title" defaultValue={initial.job_title} invalid={Boolean(err.job_title)} />
        </Field>
        <Field label={t('fields.phone')} name="phone" error={m(err.phone)}>
          <Input name="phone" type="tel" defaultValue={initial.phone} autoComplete="tel" invalid={Boolean(err.phone)} />
        </Field>
      </div>
      <div className="flex justify-end">
        <SubmitButton pendingLabel={t('common.saving')}>{t('common.save')}</SubmitButton>
      </div>
    </form>
  );
}
