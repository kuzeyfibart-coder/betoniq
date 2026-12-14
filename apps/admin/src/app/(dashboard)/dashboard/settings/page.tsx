import { normalizeStandardProfile } from '@betoniq/calculations';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany, signedAssetUrl } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { CloseCompanyForm, LogoForm } from './company-admin-forms';
import { CompanySettingsForm, type SettingsValues } from './settings-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('settings.metaTitle') };
}

async function SettingsContent() {
  const [{ company, permissions }, t] = await Promise.all([requireActiveCompany(), getT()]);
  const supabase = await createSupabaseServerClient();
  const { data: settings, error } = await supabase
    .from('company_settings')
    .select(
      'display_name, logo_path, address, city, district, postal_code, phone, email, website, report_title, report_footer, signatory_labels, brand_primary_color, brand_secondary_color, max_truck_minutes, standard_profile',
    )
    .eq('company_id', company.company_id)
    .single();

  if (error || !settings) {
    return <Alert tone="error">{t('settings.loadError')}</Alert>;
  }

  const canEdit = permissions.has('settings.manage');
  const logoUrl = await signedAssetUrl(settings.logo_path);
  const values: SettingsValues = {
    display_name: settings.display_name,
    address: settings.address ?? '',
    city: settings.city ?? '',
    district: settings.district ?? '',
    postal_code: settings.postal_code ?? '',
    phone: settings.phone ?? '',
    email: settings.email ?? '',
    website: settings.website ?? '',
    report_title: settings.report_title ?? '',
    report_footer: settings.report_footer ?? '',
    max_truck_minutes: settings.max_truck_minutes != null ? String(settings.max_truck_minutes) : '',
    standard_profile: normalizeStandardProfile(settings.standard_profile),
    signatory_labels: Array.isArray(settings.signatory_labels) ? settings.signatory_labels.map(String).join('\n') : '',
    brand_primary_color: settings.brand_primary_color,
    brand_secondary_color: settings.brand_secondary_color,
  };

  return (
    <div className="space-y-6">
      <PageBand
        image="/img/beton-doku.jpg"
        title={t('settings.title')}
        description={t('settings.intro')}
        actions={
          <a
            href="/dashboard/export"
            className="press inline-flex h-10 items-center rounded-lg border border-white/25 bg-white/5 px-4 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/15"
          >
            {t('settings.exportCsv')}
          </a>
        }
      />
      {!canEdit ? (
        <Alert tone="info">{t('settings.viewOnly')}</Alert>
      ) : null}
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <CompanySettingsForm initial={values} canEdit={canEdit} />
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader title={t('settings.logoTitle')} description={t('settings.logoIntro')} />
            <LogoForm logoUrl={logoUrl} canEdit={canEdit} />
          </Card>
          <Card>
            <CardHeader title={t('settings.reportPreviewTitle')} description={t('settings.reportPreviewIntro')} />
            <div className="rounded-xl bg-surface-alt p-4">
              <div className="paper mx-auto flex aspect-[1/1.2] max-w-56 flex-col overflow-hidden rounded-md bg-surface shadow-[0_12px_30px_-18px_rgb(0_0_0/0.35)]">
                <div className="h-2.5" style={{ backgroundColor: values.brand_primary_color }} />
                <div className="space-y-1 px-4 pt-4">
                  {logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage
                    <img src={logoUrl} alt="" className="mb-2 h-6 w-auto object-contain" />
                  ) : null}
                  <p className="font-display text-sm font-bold text-ink">{values.display_name}</p>
                  <p className="text-[11px] text-ink-soft">{values.report_title || t('settings.reportTitlePlaceholder')}</p>
                </div>
                <div className="space-y-1.5 px-4 pt-4" aria-hidden="true">
                  <div className="h-1.5 w-full rounded bg-surface-alt" />
                  <div className="h-1.5 w-5/6 rounded bg-surface-alt" />
                  <div className="h-1.5 w-4/6 rounded bg-surface-alt" />
                </div>
                <div className="mt-auto px-4 pt-6 pb-0">
                  <div className="truncate rounded-sm px-2 py-1.5 text-[10px] text-white" style={{ backgroundColor: values.brand_secondary_color }}>
                    {values.report_footer || t('settings.reportFooterPlaceholder')}
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs text-ink-soft">{t('settings.pdfNote')}</p>
          </Card>
        </div>
      </div>
      {permissions.has('company.manage') ? (
        <Card className="border-danger/40">
          <CardHeader title={t('settings.closeTitle')} description={t('settings.closeIntro')} />
          <CloseCompanyForm companyName={company.display_name ?? company.company_name} />
        </Card>
      ) : null}
    </div>
  );
}

export default function CompanySettingsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-2xl" />}>
      <SettingsContent />
    </Suspense>
  );
}
