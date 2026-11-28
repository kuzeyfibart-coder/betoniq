import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Alert, Card, CardHeader, PageHeader, Skeleton } from '@/components/ui';
import { requireActiveCompany, signedAssetUrl } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { CloseCompanyForm, LogoForm } from './company-admin-forms';
import { CompanySettingsForm, type SettingsValues } from './settings-form';

export const metadata: Metadata = { title: 'Şirket ayarları' };

async function SettingsContent() {
  const { company, permissions } = await requireActiveCompany();
  const supabase = await createSupabaseServerClient();
  const { data: settings, error } = await supabase
    .from('company_settings')
    .select(
      'display_name, logo_path, address, city, district, postal_code, phone, email, website, report_title, report_footer, signatory_labels, brand_primary_color, brand_secondary_color',
    )
    .eq('company_id', company.company_id)
    .single();

  if (error || !settings) {
    return <Alert tone="error">Şirket ayarları yüklenemedi.</Alert>;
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
    signatory_labels: Array.isArray(settings.signatory_labels) ? settings.signatory_labels.map(String).join('\n') : '',
    brand_primary_color: settings.brand_primary_color,
    brand_secondary_color: settings.brand_secondary_color,
  };

  return (
    <div className="space-y-6">
      {!canEdit ? (
        <Alert tone="info">Bu ayarları görüntüleyebilirsiniz; değiştirmek için Şirket Yöneticisi veya Kalite Müdürü yetkisi gerekir.</Alert>
      ) : null}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <CompanySettingsForm initial={values} canEdit={canEdit} />
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Şirket logosu" description="Raporlarda, web panelinde ve mobilde kullanılır" />
            <LogoForm logoUrl={logoUrl} canEdit={canEdit} />
          </Card>
          <Card>
            <CardHeader title="Verilerinizi dışa aktarın" description="Şirket bilgileri, ekip ve tesisler (CSV)" />
            <a
              href="/dashboard/export"
              className="inline-flex h-10 items-center justify-center rounded-md border border-concrete-300 bg-white px-4 text-sm font-semibold text-graphite-900 hover:bg-concrete-100"
            >
              CSV indir
            </a>
            <p className="mt-3 text-xs text-concrete-500">Modüller eklendikçe dışa aktarma kapsamı genişleyecek.</p>
          </Card>
          <Card>
            <CardHeader title="Rapor önizleme" description="Markalama özeti" />
            <div className="overflow-hidden rounded-md border border-concrete-200">
              <div className="h-2" style={{ backgroundColor: values.brand_primary_color }} />
              <div className="space-y-1 p-4">
                <p className="text-sm font-bold text-graphite-900">{values.display_name}</p>
                <p className="text-xs text-concrete-500">{values.report_title || 'Rapor başlığı'}</p>
              </div>
              <div className="px-4 py-2 text-[11px] text-white" style={{ backgroundColor: values.brand_secondary_color }}>
                {values.report_footer || 'Rapor alt bilgisi'}
              </div>
            </div>
            <p className="mt-3 text-xs text-concrete-500">PDF rapor üretimi sonraki milestone kapsamındadır.</p>
          </Card>
        </div>
      </div>
      {permissions.has('company.manage') ? (
        <Card className="border-red-200">
          <CardHeader title="Şirketi kapat" description="Aboneliği sonlandırıp şirketi arşivler. Bu işlem panelden geri alınamaz." />
          <CloseCompanyForm companyName={company.display_name ?? company.company_name} />
        </Card>
      ) : null}
    </div>
  );
}

export default function CompanySettingsPage() {
  return (
    <>
      <PageHeader title="Şirket ayarları" description="Görünen ad, iletişim bilgileri ve rapor markalama" />
      <Suspense fallback={<Skeleton className="h-[32rem] w-full" />}>
        <SettingsContent />
      </Suspense>
    </>
  );
}
