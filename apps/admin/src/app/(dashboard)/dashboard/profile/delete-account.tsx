'use client';

import { useActionState } from 'react';

import { deleteAccountAction } from '@/app/actions/account';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export function DeleteAccountForm() {
  const [state, formAction] = useActionState(deleteAccountAction, initialFormState);
  const t = useT();
  const m = useMessage();
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <ul className="list-disc space-y-1 pl-5 text-sm text-graphite-700">
        <li>{t('profile.deleteEffect1')}</li>
        <li>{t('profile.deleteEffect2')}</li>
        <li>{t('profile.deleteEffect3')}</li>
      </ul>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      <Field label={t('profile.confirmLabel')} name="confirm" error={m(state.fieldErrors?.confirm)}>
        <Input name="confirm" autoComplete="off" invalid={Boolean(state.fieldErrors?.confirm)} />
      </Field>
      <SubmitButton variant="dark" pendingLabel={t('profile.deleting')}>
        {t('profile.deleteButton')}
      </SubmitButton>
    </form>
  );
}
