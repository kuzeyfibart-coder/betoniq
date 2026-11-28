'use client';

import { PASSWORD_MIN_LENGTH } from '@betoniq/validation';
import { useActionState } from 'react';

import { setPasswordAction } from '@/app/actions/account';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

/** Invited users land here from the invitation e-mail. */
export default function SetPasswordPage() {
  const [state, formAction] = useActionState(setPasswordAction, initialFormState);
  const e = state.fieldErrors ?? {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-graphite-900">BetonIQ&apos;ya hoş geldiniz</h2>
        <p className="mt-1 text-sm text-concrete-500">
          Hesabınızı tamamlayın. Şifre en az {PASSWORD_MIN_LENGTH} karakter olmalı; harf ve rakam içermelidir.
        </p>
      </div>
      <form action={formAction} className="space-y-4" noValidate>
        {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
        <Field label="Ad soyad" name="full_name" error={e.full_name}>
          <Input name="full_name" autoComplete="name" required invalid={Boolean(e.full_name)} />
        </Field>
        <Field label="Şifre" name="password" error={e.password}>
          <Input name="password" type="password" autoComplete="new-password" required invalid={Boolean(e.password)} />
        </Field>
        <Field label="Şifre (tekrar)" name="confirmPassword" error={e.confirmPassword}>
          <Input name="confirmPassword" type="password" autoComplete="new-password" required invalid={Boolean(e.confirmPassword)} />
        </Field>
        <SubmitButton className="w-full" pendingLabel="Kaydediliyor…">
          Hesabımı oluştur
        </SubmitButton>
      </form>
    </div>
  );
}
