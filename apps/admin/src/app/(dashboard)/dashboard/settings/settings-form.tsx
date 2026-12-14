'use client';

import { useActionState } from 'react';

import { updateCompanySettingsAction } from '@/app/actions/company';
import { useMessage, useT } from '@/components/i18n-provider';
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
  max_truck_minutes: string;
  standard_profile: string;
};

export function CompanySettingsForm({ initial, canEdit }: { initial: SettingsValues; canEdit: boolean }) {
  const [state, formAction] = useActionState(updateCompanySettingsAction, initialFormState);
  const err = state.fieldErrors ?? {};
  const t = useT();
  const m = useMessage();

  return (
    <form action={formAction} noValidate>
      <fieldset disabled={!canEdit} className="space-y-6">
        {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}

        <Card>
          <CardHeader title={t('settings.siteRulesTitle')} description={t('settings.siteRulesIntro')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label={t('settings.standardProfile')} name="standard_profile" error={m(err.standard_profile)} hint={t('settings.standardProfileHint')}>
                <select
                  id="standard_profile"
                  name="standard_profile"
                  defaultValue={initial.standard_profile}
                  className="block h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink shadow-sm focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/30"
                >
                  <option value="ts13515">{t('settings.standardProfileTs13515')}</option>
                  <option value="en206">{t('settings.standardProfileEn206')}</option>
                </select>
              </Field>
            </div>
            <Field label={t('settings.maxTruckMinutes')} name="max_truck_minutes" error={m(err.max_truck_minutes)} hint={t('settings.maxTruckMinutesHint')}>
              <Input name="max_truck_minutes" inputMode="numeric" defaultValue={initial.max_truck_minutes} placeholder="90" invalid={Boolean(err.max_truck_minutes)} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('settings.generalTitle')} description={t('settings.generalIntro')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label={t('settings.displayName')} name="display_name" error={m(err.display_name)}>
                <Input name="display_name" defaultValue={initial.display_name} required invalid={Boolean(err.display_name)} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label={t('fields.address')} name="address" error={m(err.address)}>
                <Input name="address" defaultValue={initial.address} autoComplete="street-address" invalid={Boolean(err.address)} />
              </Field>
            </div>
            <Field label={t('fields.city')} name="city" error={m(err.city)}>
              <Input name="city" defaultValue={initial.city} invalid={Boolean(err.city)} />
            </Field>
            <Field label={t('fields.district')} name="district" error={m(err.district)}>
              <Input name="district" defaultValue={initial.district} invalid={Boolean(err.district)} />
            </Field>
            <Field label={t('settings.postalCode')} name="postal_code" error={m(err.postal_code)}>
              <Input name="postal_code" defaultValue={initial.postal_code} inputMode="numeric" maxLength={5} invalid={Boolean(err.postal_code)} />
            </Field>
            <Field label={t('fields.phone')} name="phone" error={m(err.phone)}>
              <Input name="phone" type="tel" defaultValue={initial.phone} invalid={Boolean(err.phone)} />
            </Field>
            <Field label={t('settings.email')} name="email" error={m(err.email)}>
              <Input name="email" type="email" defaultValue={initial.email} invalid={Boolean(err.email)} />
            </Field>
            <Field label={t('settings.website')} name="website" error={m(err.website)}>
              <Input name="website" type="url" defaultValue={initial.website} placeholder="https://" invalid={Boolean(err.website)} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader
            title={t('settings.brandingTitle')}
            description={t('settings.brandingIntro')}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label={t('settings.reportTitle')} name="report_title" error={m(err.report_title)}>
                <Input name="report_title" defaultValue={initial.report_title} placeholder={t('settings.reportTitleExample')} invalid={Boolean(err.report_title)} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label={t('settings.reportFooter')} name="report_footer" error={m(err.report_footer)}>
                <Textarea name="report_footer" rows={2} defaultValue={initial.report_footer} invalid={Boolean(err.report_footer)} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field
                label={t('settings.signatories')}
                name="signatory_labels"
                error={m(err.signatory_labels)}
                hint={t('settings.signatoriesHint')}
              >
                <Textarea name="signatory_labels" rows={3} defaultValue={initial.signatory_labels} invalid={Boolean(err.signatory_labels)} />
              </Field>
            </div>
            <Field
              label={t('settings.primaryColor')}
              name="brand_primary_color"
              error={m(err.brand_primary_color)}
              hint={t('settings.primaryColorHint')}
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
              label={t('settings.secondaryColor')}
              name="brand_secondary_color"
              error={m(err.brand_secondary_color)}
              hint={t('settings.secondaryColorHint')}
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
            <SubmitButton pendingLabel={t('common.saving')}>{t('settings.saveSettings')}</SubmitButton>
          </div>
        ) : null}
      </fieldset>
    </form>
  );
}
