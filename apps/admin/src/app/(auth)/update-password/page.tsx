'use client';

import { PASSWORD_MIN_LENGTH } from '@betoniq/validation';
import { useActionState } from 'react';

import { updatePasswordAction } from '@/app/actions/auth';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export default function UpdatePasswordPage() {
  const [state, formAction] = useActionState(updatePasswordAction, initialFormState);
  const t = useT();
  const m = useMessage();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-graphite-900">{t('auth.updatePasswordTitle')}</h2>
        <p className="mt-1 text-sm text-concrete-500">
          {t('auth.updatePasswordIntro', { min: PASSWORD_MIN_LENGTH })}
        </p>
      </div>
      <form action={formAction} className="space-y-4" noValidate>
        {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <Field label={t('auth.newPassword')} name="password" error={m(state.fieldErrors?.password)}>
          <Input name="password" type="password" autoComplete="new-password" required invalid={Boolean(state.fieldErrors?.password)} />
        </Field>
        <Field label={t('auth.newPasswordRepeat')} name="confirmPassword" error={m(state.fieldErrors?.confirmPassword)}>
          <Input
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            invalid={Boolean(state.fieldErrors?.confirmPassword)}
          />
        </Field>
        <SubmitButton className="w-full" pendingLabel={t('common.saving')}>
          {t('auth.updatePasswordButton')}
        </SubmitButton>
      </form>
    </div>
  );
}
