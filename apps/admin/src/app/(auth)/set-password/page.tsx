'use client';

import { PASSWORD_MIN_LENGTH } from '@betoniq/validation';
import { useActionState } from 'react';

import { setPasswordAction } from '@/app/actions/account';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

/** Invited users land here from the invitation e-mail. */
export default function SetPasswordPage() {
  const [state, formAction] = useActionState(setPasswordAction, initialFormState);
  const e = state.fieldErrors ?? {};
  const t = useT();
  const m = useMessage();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-graphite-900">{t('auth.setPasswordTitle')}</h2>
        <p className="mt-1 text-sm text-concrete-500">
          {t('auth.setPasswordIntro', { min: PASSWORD_MIN_LENGTH })}
        </p>
      </div>
      <form action={formAction} className="space-y-4" noValidate>
        {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <Field label={t('auth.fullName')} name="full_name" error={m(e.full_name)}>
          <Input name="full_name" autoComplete="name" required invalid={Boolean(e.full_name)} />
        </Field>
        <Field label={t('auth.password')} name="password" error={m(e.password)}>
          <Input name="password" type="password" autoComplete="new-password" required invalid={Boolean(e.password)} />
        </Field>
        <Field label={t('auth.passwordRepeat')} name="confirmPassword" error={m(e.confirmPassword)}>
          <Input name="confirmPassword" type="password" autoComplete="new-password" required invalid={Boolean(e.confirmPassword)} />
        </Field>
        <SubmitButton className="w-full" pendingLabel={t('common.saving')}>
          {t('auth.setPasswordButton')}
        </SubmitButton>
      </form>
    </div>
  );
}
