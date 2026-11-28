'use client';

import { useActionState } from 'react';

import { deleteAccountAction } from '@/app/actions/account';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export function DeleteAccountForm() {
  const [state, formAction] = useActionState(deleteAccountAction, initialFormState);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <ul className="list-disc space-y-1 pl-5 text-sm text-graphite-700">
        <li>Adınız, telefonunuz ve e-postanız silinir; tekrar giriş yapamazsınız.</li>
        <li>Girdiğiniz kalite kayıtları yasal saklama gereği silinmez, &quot;Silinmiş kullanıcı&quot; adıyla görünür.</li>
        <li>Bir şirketin tek yöneticisiyseniz önce yöneticiliği devretmeniz veya şirketi kapatmanız gerekir.</li>
      </ul>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      <Field label="Onaylamak için SİL yazın" name="confirm" error={state.fieldErrors?.confirm}>
        <Input name="confirm" autoComplete="off" invalid={Boolean(state.fieldErrors?.confirm)} />
      </Field>
      <SubmitButton variant="dark" pendingLabel="Hesabınız siliniyor…">
        Hesabımı kalıcı olarak sil
      </SubmitButton>
    </form>
  );
}
