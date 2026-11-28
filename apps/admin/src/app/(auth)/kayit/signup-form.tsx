'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { signUpAction } from '@/app/actions/auth';
import { SubmitButton } from '@/components/submit-button';
import { Turnstile } from '@/components/turnstile';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export function SignUpForm() {
  const [state, formAction] = useActionState(signUpAction, initialFormState);

  if (state.status === 'success') {
    return (
      <div className="space-y-4">
        <Alert tone="success">{state.message}</Alert>
        <p className="text-sm text-concrete-500">
          E-posta birkaç dakika içinde gelmezse istenmeyen (spam) klasörünü kontrol edin.
        </p>
        <Link href="/login" className="text-sm font-medium text-accent-600 hover:underline">
          Giriş sayfasına dön
        </Link>
      </div>
    );
  }

  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}

      <Field label="Ad soyad" name="full_name" error={e.full_name}>
        <Input name="full_name" autoComplete="name" required invalid={Boolean(e.full_name)} />
      </Field>
      <Field label="E-posta" name="email" error={e.email}>
        <Input name="email" type="email" autoComplete="email" placeholder="ornek@firma.com.tr" required invalid={Boolean(e.email)} />
      </Field>
      <Field label="Şifre" name="password" error={e.password} hint="En az 10 karakter; harf ve rakam içermeli.">
        <Input name="password" type="password" autoComplete="new-password" required invalid={Boolean(e.password)} />
      </Field>
      <Field label="Şifre (tekrar)" name="confirmPassword" error={e.confirmPassword}>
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
            <Link href="/kullanim-kosullari" target="_blank" className="font-medium text-accent-600 hover:underline">
              Kullanım koşullarını
            </Link>{' '}
            ve{' '}
            <Link href="/gizlilik" target="_blank" className="font-medium text-accent-600 hover:underline">
              gizlilik politikasını
            </Link>{' '}
            okudum, kabul ediyorum.{' '}
            <Link href="/kvkk" target="_blank" className="text-concrete-500 hover:underline">
              KVKK aydınlatma metni
            </Link>
          </span>
        </label>
        {e.accept_terms ? (
          <p id="accept_terms-error" className="text-xs font-medium text-red-600">
            {e.accept_terms}
          </p>
        ) : null}
      </div>

      <Turnstile resetKey={state} />

      <SubmitButton className="w-full" pendingLabel="Hesap oluşturuluyor…">
        Ücretsiz deneyin
      </SubmitButton>
      <p className="text-center text-sm text-concrete-500">
        Zaten hesabınız var mı?{' '}
        <Link href="/login" className="font-medium text-accent-600 hover:underline">
          Giriş yapın
        </Link>
      </p>
    </form>
  );
}
