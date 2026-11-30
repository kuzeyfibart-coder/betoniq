'use client';

import { useActionState } from 'react';

import { updateCompanySettingsAction } from '@/app/actions/company';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Card, CardHeader, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export type SettingsValues = {
  display_name: string;
  address: string;
  city: string;
  district: string;
  postal_code: string;
  phone: string;
  email: string;
  website: string;
  report_title: string;
  report_footer: string;
  signatory_labels: string;
  brand_primary_color: string;
  brand_secondary_color: string;
};

export function CompanySettingsForm({ initial, canEdit }: { initial: SettingsValues; canEdit: boolean }) {
  const [state, formAction] = useActionState(updateCompanySettingsAction, initialFormState);
  const err = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate>
      <fieldset disabled={!canEdit} className="space-y-6">
        {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}

        <Card>
          <CardHeader title="Genel bilgiler" description="Raporlarda ve uygulamada görünen şirket bilgileri" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Görünen ad" name="display_name" error={err.display_name}>
                <Input name="display_name" defaultValue={initial.display_name} required invalid={Boolean(err.display_name)} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Adres" name="address" error={err.address}>
                <Input name="address" defaultValue={initial.address} autoComplete="street-address" invalid={Boolean(err.address)} />
              </Field>
            </div>
            <Field label="İl" name="city" error={err.city}>
              <Input name="city" defaultValue={initial.city} invalid={Boolean(err.city)} />
            </Field>
            <Field label="İlçe" name="district" error={err.district}>
              <Input name="district" defaultValue={initial.district} invalid={Boolean(err.district)} />
            </Field>
            <Field label="Posta kodu" name="postal_code" error={err.postal_code}>
              <Input name="postal_code" defaultValue={initial.postal_code} inputMode="numeric" maxLength={5} invalid={Boolean(err.postal_code)} />
            </Field>
            <Field label="Telefon" name="phone" error={err.phone}>
              <Input name="phone" type="tel" defaultValue={initial.phone} invalid={Boolean(err.phone)} />
            </Field>
            <Field label="E-posta" name="email" error={err.email}>
              <Input name="email" type="email" defaultValue={initial.email} invalid={Boolean(err.email)} />
            </Field>
            <Field label="Web sitesi" name="website" error={err.website}>
              <Input name="website" type="url" defaultValue={initial.website} placeholder="https://" invalid={Boolean(err.website)} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Rapor markalama"
            description="Deney raporlarınızın görünümü: başlık, alt bilgi, imza alanları ve şirketinizin renkleri."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Rapor başlığı" name="report_title" error={err.report_title}>
                <Input name="report_title" defaultValue={initial.report_title} placeholder="Beton Deney Raporu" invalid={Boolean(err.report_title)} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Rapor alt bilgisi" name="report_footer" error={err.report_footer}>
                <Textarea name="report_footer" rows={2} defaultValue={initial.report_footer} invalid={Boolean(err.report_footer)} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field
                label="İmza etiketleri"
                name="signatory_labels"
                error={err.signatory_labels}
                hint="Her satıra bir etiket (en fazla 6). Örn: Hazırlayan, Kontrol Eden, Onaylayan"
              >
                <Textarea name="signatory_labels" rows={3} defaultValue={initial.signatory_labels} invalid={Boolean(err.signatory_labels)} />
              </Field>
            </div>
            <Field
              label="Raporun ana rengi"
              name="brand_primary_color"
              error={err.brand_primary_color}
              hint="Raporun en üstündeki renkli şerit. Genelde şirket logonuzun rengi seçilir."
            >
              <Input
                name="brand_primary_color"
                type="color"
                defaultValue={initial.brand_primary_color}
                className="h-10 p-1"
                invalid={Boolean(err.brand_primary_color)}
              />
            </Field>
            <Field
              label="Raporun ikincil rengi"
              name="brand_secondary_color"
              error={err.brand_secondary_color}
              hint="Raporun en altındaki alt bilgi şeridi. Kaydedince sağdaki rapor görünümünde görürsünüz."
            >
              <Input
                name="brand_secondary_color"
                type="color"
                defaultValue={initial.brand_secondary_color}
                className="h-10 p-1"
                invalid={Boolean(err.brand_secondary_color)}
              />
            </Field>
          </div>
        </Card>

        {canEdit ? (
          <div className="flex justify-end">
            <SubmitButton pendingLabel="Kaydediliyor…">Ayarları kaydet</SubmitButton>
          </div>
        ) : null}
      </fieldset>
    </form>
  );
}
