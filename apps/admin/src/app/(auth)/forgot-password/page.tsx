'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { requestPasswordResetAction } from '@/app/actions/auth';
import { SubmitButton } from '@/components/submit-button';
import { Turnstile } from '@/components/turnstile';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export default function ForgotPasswordPage() {
  const [state, formAction] = useActionState(requestPasswordResetAction, initialFormState);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-graphite-900">Şifremi unuttum</h2>
        <p className="mt-1 text-sm text-concrete-500">E-posta adresinize bir şifre yenileme bağlantısı göndereceğiz.</p>
      </div>
      {state.status === 'success' ? (
        <Alert tone="success">{state.message}</Alert>
      ) : (
        <form action={formAction} className="space-y-4" noValidate>
          {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
          <Field label="E-posta" name="email" error={state.fieldErrors?.email}>
            <Input name="email" type="email" autoComplete="email" required invalid={Boolean(state.fieldErrors?.email)} />
          </Field>
          <Turnstile resetKey={state} />
          <SubmitButton className="w-full" pendingLabel="Gönderiliyor…">
            Bağlantı gönder
          </SubmitButton>
        </form>
      )}
      <p className="text-center text-sm">
        <Link href="/login" className="font-medium text-accent-600 hover:underline">
          Girişe dön
        </Link>
      </p>
    </div>
  );
}
