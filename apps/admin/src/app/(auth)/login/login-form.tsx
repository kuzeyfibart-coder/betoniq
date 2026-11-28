'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useActionState } from 'react';

import { signInAction } from '@/app/actions/auth';
import { SubmitButton } from '@/components/submit-button';
import { Turnstile } from '@/components/turnstile';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export function LoginForm() {
  const params = useSearchParams();
  const [state, formAction] = useActionState(signInAction, initialFormState);
  const linkError = params.get('error') === 'link';

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={params.get('next') ?? '/dashboard'} />
      {linkError ? <Alert tone="error">Bağlantı geçersiz veya süresi dolmuş. Lütfen yeniden deneyin.</Alert> : null}
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}

      <Field label="E-posta" name="email" error={state.fieldErrors?.email}>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          placeholder="ornek@firma.com.tr"
          required
          invalid={Boolean(state.fieldErrors?.email)}
        />
      </Field>
      <Field label="Şifre" name="password" error={state.fieldErrors?.password}>
        <Input name="password" type="password" autoComplete="current-password" required invalid={Boolean(state.fieldErrors?.password)} />
      </Field>

      <Turnstile resetKey={state} />

      <SubmitButton className="w-full" pendingLabel="Giriş yapılıyor…">
        Giriş yap
      </SubmitButton>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className="font-medium text-accent-600 hover:underline">
          Şifremi unuttum
        </Link>
      </p>
      <p className="border-t border-concrete-200 pt-4 text-center text-sm text-concrete-500">
        Hesabınız yok mu?{' '}
        <Link href="/kayit" className="font-medium text-accent-600 hover:underline">
          Ücretsiz deneyin
        </Link>
      </p>
    </form>
  );
}
