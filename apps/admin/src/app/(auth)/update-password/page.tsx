'use client';

import { PASSWORD_MIN_LENGTH } from '@betoniq/validation';
import { useActionState } from 'react';

import { updatePasswordAction } from '@/app/actions/auth';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export default function UpdatePasswordPage() {
  const [state, formAction] = useActionState(updatePasswordAction, initialFormState);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-graphite-900">Yeni şifre belirleyin</h2>
        <p className="mt-1 text-sm text-concrete-500">
          En az {PASSWORD_MIN_LENGTH} karakter; en az bir harf ve bir rakam içermelidir.
        </p>
      </div>
      <form action={formAction} className="space-y-4" noValidate>
        {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <Field label="Yeni şifre" name="password" error={state.fieldErrors?.password}>
          <Input name="password" type="password" autoComplete="new-password" required invalid={Boolean(state.fieldErrors?.password)} />
        </Field>
        <Field label="Yeni şifre (tekrar)" name="confirmPassword" error={state.fieldErrors?.confirmPassword}>
          <Input
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            invalid={Boolean(state.fieldErrors?.confirmPassword)}
          />
        </Field>
        <SubmitButton className="w-full" pendingLabel="Kaydediliyor…">
          Şifreyi kaydet
        </SubmitButton>
      </form>
    </div>
  );
}
