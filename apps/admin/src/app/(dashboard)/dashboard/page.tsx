import { PERMISSION_LABELS, PERMISSIONS, ROLE_LABELS } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Badge, Card, CardHeader, PageHeader, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';

export const metadata: Metadata = { title: 'Panel' };

const KPI_PLACEHOLDERS = [
  { label: 'Bugün alınan numune', hint: 'Numune modülü' },
  { label: 'Bu hafta kırılacak', hint: '7 / 28 günlük plan' },
  { label: 'Kalibrasyonu yaklaşan cihaz', hint: 'Cihaz yönetimi' },
  { label: 'Açık DÖF', hint: 'Kalite yönetimi' },
];

async function CompanyOverview() {
  const { company, permissions } = await requireActiveCompany();
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="Hoş geldiniz" description="BetonIQ beton kalite yönetimi" />
        <p className="text-sm leading-6 text-graphite-700">
          <strong>{company.display_name ?? company.company_name}</strong> için oturum, şirket seçimi, rol bazlı yetkilendirme ve
          veritabanı güvenliği (Row Level Security) aktif. Numune, laboratuvar, agrega, saha kontrol, DÖF ve raporlama modülleri sonraki
          aşamalarda bu panele eklenecek.
        </p>
        <div className="mt-6">
          <p className="text-sm font-semibold text-graphite-900">Şu an kullanabilecekleriniz</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[
              {
                href: '/dashboard/settings' as const,
                title: 'Şirket ayarları',
                description: permissions.has('settings.manage')
                  ? 'Görünen ad, iletişim bilgileri, rapor başlığı ve marka renkleri'
                  : 'Şirket bilgilerini görüntüleyin',
              },
              { href: '/dashboard/profile' as const, title: 'Profilim', description: 'Ad soyad, telefon ve unvan bilgileriniz' },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group rounded-md border border-concrete-200 bg-white p-4 transition hover:border-accent-500 hover:shadow-sm"
              >
                <span className="flex items-center justify-between font-semibold text-graphite-900">
                  {item.title}
                  <span className="text-concrete-400 group-hover:text-accent-600" aria-hidden="true">
                    ›
                  </span>
                </span>
                <span className="mt-1 block text-sm text-concrete-500">{item.description}</span>
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-6 rounded-md border border-dashed border-concrete-300 bg-concrete-50 p-4 text-sm text-concrete-500">
          EBİS kayıtları yalnızca <strong>manuel takip</strong> amaçlıdır; resmi EBİS sistemiyle otomatik entegrasyon bulunmamaktadır.
        </div>
      </Card>
      <Card>
        <CardHeader title="Yetkileriniz" description={ROLE_LABELS[company.role]} />
        <ul className="space-y-1.5 text-sm">
          {PERMISSIONS.map((p) => (
            <li key={p} className="flex items-center gap-2">
              <span
                className={permissions.has(p) ? 'h-2 w-2 rounded-full bg-emerald-500' : 'h-2 w-2 rounded-full bg-concrete-300'}
                aria-hidden="true"
              />
              <span className={permissions.has(p) ? 'text-graphite-800' : 'text-concrete-400'}>
                {PERMISSION_LABELS[p]}
                <span className="sr-only">{permissions.has(p) ? ' (var)' : ' (yok)'}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-concrete-500">Yetkiler veritabanında doğrulanır; bu liste yalnızca bilgilendirme amaçlıdır.</p>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Panel" description="Kalite süreçlerinin genel görünümü" />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPI_PLACEHOLDERS.map((k) => (
          <Card key={k.label} className="p-5">
            <div className="flex items-start justify-between">
              <p className="text-sm font-medium text-concrete-500">{k.label}</p>
              <Badge>Yakında</Badge>
            </div>
            <p className="mt-3 text-3xl font-bold text-concrete-300">—</p>
            <p className="mt-1 text-xs text-concrete-400">{k.hint}</p>
          </Card>
        ))}
      </div>
      <Suspense
        fallback={
          <div className="grid gap-6 lg:grid-cols-3">
            <Skeleton className="h-64 lg:col-span-2" />
            <Skeleton className="h-64" />
          </div>
        }
      >
        <CompanyOverview />
      </Suspense>
    </>
  );
}
