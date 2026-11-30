'use client';

import { COMPANY_TYPES } from '@betoniq/shared';
import { useActionState } from 'react';

import { createCompanyAction } from '@/app/actions/onboarding';
import { SubmitButton } from '@/components/submit-button';
import { useMessage, useT } from '@/components/i18n-provider';
import { StepHeading } from '@/components/split-shell';
import { Alert, Card, Field, Input, cx } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export function OnboardingForm() {
  const [state, formAction] = useActionState(createCompanyAction, initialFormState);
  const e = state.fieldErrors ?? {};
  const t = useT();
  const m = useMessage();

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}

      <Card>
        <StepHeading step={1} title={t('onboarding.step1Title')} description={t('onboarding.step1Intro')} />
        <div className="space-y-4">
          <Field label={t('onboarding.companyName')} name="name" error={m(e.name)}>
            <Input name="name" placeholder={t('onboarding.companyNamePlaceholder')} required invalid={Boolean(e.name)} />
          </Field>
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium text-graphite-800">{t('onboarding.companyType')}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {COMPANY_TYPES.map((type, i) => (
                <label
                  key={type}
                  className={cx(
                    'press flex cursor-pointer items-center gap-3 rounded-xl border border-concrete-300 bg-white px-4 py-3 text-sm font-medium text-graphite-800 hover:border-concrete-400',
                    'has-[:checked]:border-accent-500 has-[:checked]:bg-accent-100 has-[:checked]:ring-2 has-[:checked]:ring-accent-500/20',
                  )}
                >
                  <input type="radio" name="company_type" value={type} defaultChecked={i === 0} className="accent-accent-500" />
                  {t(`companyTypes.${type}`)}
                </label>
              ))}
            </div>
            {e.company_type ? <p className="text-xs font-medium text-red-600">{m(e.company_type)}</p> : null}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('onboarding.cityOptional')} name="city" error={m(e.city)}>
              <Input name="city" placeholder={t('onboarding.cityPlaceholder')} invalid={Boolean(e.city)} />
            </Field>
            <Field label={t('onboarding.taxOptional')} name="tax_number" error={m(e.tax_number)}>
              <Input name="tax_number" inputMode="numeric" maxLength={11} invalid={Boolean(e.tax_number)} />
            </Field>
          </div>
        </div>
      </Card>

      <Card>
        <StepHeading step={2} title={t('onboarding.step2Title')} description={t('onboarding.step2Intro')} />
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <Field label={t('onboarding.plantName')} name="plant_name" error={m(e.plant_name)}>
            <Input name="plant_name" defaultValue={t('onboarding.plantNameDefault')} required invalid={Boolean(e.plant_name)} />
          </Field>
          <Field label={t('onboarding.plantCode')} name="plant_code" error={m(e.plant_code)} hint={t('onboarding.plantCodeHint')}>
            <Input name="plant_code" defaultValue="MERKEZ" maxLength={20} className="uppercase" required invalid={Boolean(e.plant_code)} />
          </Field>
        </div>
        <p className="mt-3 text-xs text-concrete-500">{t('onboarding.morePlants')}</p>
      </Card>

      <SubmitButton className="w-full" pendingLabel={t('onboarding.creating')}>
        {t('onboarding.create')}
      </SubmitButton>
    </form>
  );
}
