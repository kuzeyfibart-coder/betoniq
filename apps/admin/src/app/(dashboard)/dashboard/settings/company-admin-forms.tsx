'use client';

import { useActionState } from 'react';

import { closeCompanyAction, uploadLogoAction } from '@/app/actions/account';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export function LogoForm({ logoUrl, canEdit }: { logoUrl: string | null; canEdit: boolean }) {
  const [state, formAction] = useActionState(uploadLogoAction, initialFormState);
  return (
    <div className="space-y-3">
      <div className="flex h-28 items-center justify-center rounded-md border border-dashed border-concrete-300 bg-concrete-50">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage
          <img src={logoUrl} alt="Şirket logosu" className="max-h-24 max-w-[80%] object-contain" />
        ) : (
          <span className="text-sm text-concrete-500">Henüz logo yüklenmedi</span>
        )}
      </div>
      {canEdit ? (
        <form action={formAction} className="space-y-3" noValidate>
          {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
          {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
          <Field label="Yeni logo" name="logo" error={state.fieldErrors?.logo} hint="PNG, JPEG veya WebP; en fazla 2 MB.">
            <input
              id="logo"
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="block w-full text-sm text-graphite-700 file:mr-3 file:rounded-md file:border-0 file:bg-concrete-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-concrete-200"
            />
          </Field>
          <SubmitButton variant="secondary" pendingLabel="Yükleniyor…">
            Logoyu yükle
          </SubmitButton>
        </form>
      ) : null}
      <p className="text-xs leading-5 text-concrete-500">
        Logo herkese açık olmayan, şirketinize özel bir depoda saklanır ve web ile mobilde gösterilir.
      </p>
    </div>
  );
}

export function CloseCompanyForm({ companyName }: { companyName: string }) {
  const [state, formAction] = useActionState(closeCompanyAction, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <ul className="list-disc space-y-1 pl-5 text-sm text-graphite-700">
        <li>Şirket arşivlenir; hiçbir kullanıcı giriş yapamaz.</li>
        <li>Kayıtlar yasal saklama süresi boyunca korunur.</li>
        <li>
          Mağaza aboneliğiniz varsa Google Play / App Store hesabınızdan <strong>ayrıca iptal etmeniz</strong> gerekir.
        </li>
      </ul>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      <Field label="Kapatma gerekçesi" name="reason" error={e.reason}>
        <Input name="reason" invalid={Boolean(e.reason)} />
      </Field>
      <Field label={`Onaylamak için şirket adını yazın: ${companyName}`} name="confirm_name" error={e.confirm_name}>
        <Input name="confirm_name" autoComplete="off" invalid={Boolean(e.confirm_name)} />
      </Field>
      <SubmitButton variant="dark" pendingLabel="Kapatılıyor…">
        Şirketi kapat
      </SubmitButton>
    </form>
  );
}
