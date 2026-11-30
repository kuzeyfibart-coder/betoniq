'use client';

import { COMPANY_TYPE_LABELS, COMPANY_TYPES } from '@betoniq/shared';
import { useActionState } from 'react';

import { createCompanyAction } from '@/app/actions/onboarding';
import { SubmitButton } from '@/components/submit-button';
import { StepHeading } from '@/components/split-shell';
import { Alert, Card, Field, Input, cx } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export function OnboardingForm() {
  const [state, formAction] = useActionState(createCompanyAction, initialFormState);
  const e = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}

      <Card>
        <StepHeading step={1} title="Şirketiniz" description="Raporlarda ve ekibinize giden davetlerde bu ad görünür." />
        <div className="space-y-4">
          <Field label="Şirket adı" name="name" error={e.name}>
            <Input name="name" placeholder="Örn. Tarsus İmar Hazır Beton" required invalid={Boolean(e.name)} />
          </Field>
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium text-graphite-800">Şirket türü</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {COMPANY_TYPES.map((t, i) => (
                <label
                  key={t}
                  className={cx(
                    'press flex cursor-pointer items-center gap-3 rounded-xl border border-concrete-300 bg-white px-4 py-3 text-sm font-medium text-graphite-800 hover:border-concrete-400',
                    'has-[:checked]:border-accent-500 has-[:checked]:bg-accent-100 has-[:checked]:ring-2 has-[:checked]:ring-accent-500/20',
                  )}
                >
                  <input type="radio" name="company_type" value={t} defaultChecked={i === 0} className="accent-accent-500" />
                  {COMPANY_TYPE_LABELS[t]}
                </label>
              ))}
            </div>
            {e.company_type ? <p className="text-xs font-medium text-red-600">{e.company_type}</p> : null}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="İl (isteğe bağlı)" name="city" error={e.city}>
              <Input name="city" placeholder="Örn. Mersin" invalid={Boolean(e.city)} />
            </Field>
            <Field label="Vergi / TC kimlik no (isteğe bağlı)" name="tax_number" error={e.tax_number}>
              <Input name="tax_number" inputMode="numeric" maxLength={11} invalid={Boolean(e.tax_number)} />
            </Field>
          </div>
        </div>
      </Card>

      <Card>
        <StepHeading step={2} title="İlk tesisiniz" description="Numuneler ve kayıtlar tesise bağlı tutulur." />
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <Field label="Tesis adı" name="plant_name" error={e.plant_name}>
            <Input name="plant_name" defaultValue="Merkez Tesis" required invalid={Boolean(e.plant_name)} />
          </Field>
          <Field label="Tesis kodu" name="plant_code" error={e.plant_code} hint="Sonradan değiştirilemez.">
            <Input name="plant_code" defaultValue="MERKEZ" maxLength={20} className="uppercase" required invalid={Boolean(e.plant_code)} />
          </Field>
        </div>
        <p className="mt-3 text-xs text-concrete-500">Daha fazla tesisi daha sonra Tesisler sayfasından ekleyebilirsiniz.</p>
      </Card>

      <SubmitButton className="w-full" pendingLabel="Şirketiniz oluşturuluyor…">
        Şirketi oluştur ve 14 günlük denemeyi başlat
      </SubmitButton>
    </form>
  );
}
