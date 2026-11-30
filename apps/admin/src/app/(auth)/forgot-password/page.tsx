'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { requestPasswordResetAction } from '@/app/actions/auth';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Turnstile } from '@/components/turnstile';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export default function ForgotPasswordPage() {
  const [state, formAction] = useActionState(requestPasswordResetAction, initialFormState);
  const t = useT();
  const m = useMessage();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-graphite-900">{t('auth.forgotTitle')}</h2>
        <p className="mt-1 text-sm text-concrete-500">{t('auth.forgotIntro')}</p>
      </div>
      {state.status === 'success' ? (
        <Alert tone="success">{state.message}</Alert>
      ) : (
        <form action={formAction} className="space-y-4" noValidate>
          {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
          <Field label={t('auth.email')} name="email" error={m(state.fieldErrors?.email)}>
            <Input name="email" type="email" autoComplete="email" required invalid={Boolean(state.fieldErrors?.email)} />
          </Field>
          <Turnstile resetKey={state} />
          <SubmitButton className="w-full" pendingLabel={t('auth.sending')}>
            {t('auth.sendLink')}
          </SubmitButton>
        </form>
      )}
      <p className="text-center text-sm">
        <Link href="/login" className="font-medium text-accent-600 hover:underline">
          {t('auth.backToSignIn')}
        </Link>
      </p>
    </div>
  );
}
