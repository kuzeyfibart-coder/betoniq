'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { signUpAction } from '@/app/actions/auth';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Turnstile } from '@/components/turnstile';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export function SignUpForm() {
  const [state, formAction] = useActionState(signUpAction, initialFormState);
  const t = useT();
  const m = useMessage();

  if (state.status === 'success') {
    return (
      <div className="space-y-4">
        <Alert tone="success">{state.message}</Alert>
        <p className="text-sm text-concrete-500">
          {t('auth.checkSpam')}
        </p>
        <Link href="/login" className="text-sm font-medium text-accent-600 hover:underline">
          {t('auth.backToLogin')}
        </Link>
      </div>
    );
  }

  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}

      <Field label={t('auth.fullName')} name="full_name" error={m(e.full_name)}>
        <Input name="full_name" autoComplete="name" required invalid={Boolean(e.full_name)} />
      </Field>
      <Field label={t('auth.email')} name="email" error={m(e.email)}>
        <Input name="email" type="email" autoComplete="email" placeholder={t('auth.emailPlaceholder')} required invalid={Boolean(e.email)} />
      </Field>
      <Field label={t('auth.password')} name="password" error={m(e.password)} hint={t('auth.passwordHint')}>
        <Input name="password" type="password" autoComplete="new-password" required invalid={Boolean(e.password)} />
      </Field>
      <Field label={t('auth.passwordRepeat')} name="confirmPassword" error={m(e.confirmPassword)}>
        <Input name="confirmPassword" type="password" autoComplete="new-password" required invalid={Boolean(e.confirmPassword)} />
      </Field>

      <div className="space-y-1.5">
        <label className="flex items-start gap-2.5 text-sm text-graphite-700">
          <input
            type="checkbox"
            name="accept_terms"
            className="mt-0.5 h-4 w-4 rounded border-concrete-300 accent-accent-500"
            aria-describedby={e.accept_terms ? 'accept_terms-error' : undefined}
          />
          <span>
            {t('auth.termsPrefix') ? `${t('auth.termsPrefix')} ` : null}
            <Link href="/kullanim-kosullari" target="_blank" className="font-medium text-accent-600 hover:underline">
              {t('auth.termsLink')}
            </Link>{' '}
            {t('auth.termsAnd')}{' '}
            <Link href="/gizlilik" target="_blank" className="font-medium text-accent-600 hover:underline">
              {t('auth.privacyLink')}
            </Link>
            {t('auth.termsSuffix')}{' '}
            <Link href="/kvkk" target="_blank" className="text-concrete-500 hover:underline">
              {t('auth.kvkkLink')}
            </Link>
          </span>
        </label>
        {e.accept_terms ? (
          <p id="accept_terms-error" className="text-xs font-medium text-red-600">
            {m(e.accept_terms)}
          </p>
        ) : null}
      </div>

      <Turnstile resetKey={state} />

      <SubmitButton className="w-full" pendingLabel={t('auth.signupPending')}>
        {t('auth.tryFree')}
      </SubmitButton>
      <p className="text-center text-sm text-concrete-500">
        {t('auth.haveAccount')}{' '}
        <Link href="/login" className="font-medium text-accent-600 hover:underline">
          {t('auth.signInLink')}
        </Link>
      </p>
    </form>
  );
}
