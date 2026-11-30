'use client';

import { useActionState } from 'react';

import { closeCompanyAction, uploadLogoAction } from '@/app/actions/account';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export function LogoForm({ logoUrl, canEdit }: { logoUrl: string | null; canEdit: boolean }) {
  const [state, formAction] = useActionState(uploadLogoAction, initialFormState);
  const t = useT();
  const m = useMessage();
  return (
    <div className="space-y-3">
      <div className="flex h-28 items-center justify-center rounded-md border border-dashed border-concrete-300 bg-concrete-50">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage
          <img src={logoUrl} alt={t('settings.logoAlt')} className="max-h-24 max-w-[80%] object-contain" />
        ) : (
          <span className="text-sm text-concrete-500">{t('settings.noLogo')}</span>
        )}
      </div>
      {canEdit ? (
        <form action={formAction} className="space-y-3" noValidate>
          {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
          {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
          <Field label={t('settings.newLogo')} name="logo" error={m(state.fieldErrors?.logo)} hint={t('settings.logoHint')}>
            <input
              id="logo"
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="block w-full text-sm text-graphite-700 file:mr-3 file:rounded-md file:border-0 file:bg-concrete-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-concrete-200"
            />
          </Field>
          <SubmitButton variant="secondary" pendingLabel={t('settings.uploading')}>
            {t('settings.uploadLogo')}
          </SubmitButton>
        </form>
      ) : null}
      <p className="text-xs leading-5 text-concrete-500">
        {t('settings.logoPrivacy')}
      </p>
    </div>
  );
}

export function CloseCompanyForm({ companyName }: { companyName: string }) {
  const [state, formAction] = useActionState(closeCompanyAction, initialFormState);
  const e = state.fieldErrors ?? {};
  const t = useT();
  const m = useMessage();
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <ul className="list-disc space-y-1 pl-5 text-sm text-graphite-700">
        <li>{t('settings.closeEffect1')}</li>
        <li>{t('settings.closeEffect2')}</li>
        <li>
          {t('settings.closeEffect3Start')} <strong>{t('settings.closeEffect3Strong')}</strong> {t('settings.closeEffect3End')}
        </li>
      </ul>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      <Field label={t('settings.closeReason')} name="reason" error={m(e.reason)}>
        <Input name="reason" invalid={Boolean(e.reason)} />
      </Field>
      <Field label={t('settings.confirmName', { name: companyName })} name="confirm_name" error={m(e.confirm_name)}>
        <Input name="confirm_name" autoComplete="off" invalid={Boolean(e.confirm_name)} />
      </Field>
      <SubmitButton variant="dark" pendingLabel={t('settings.closing')}>
        {t('settings.closeButton')}
      </SubmitButton>
    </form>
  );
}
