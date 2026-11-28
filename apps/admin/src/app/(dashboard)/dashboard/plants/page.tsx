import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Alert, Card, CardHeader, PageHeader, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { NewPlantForm, PlantRow, type PlantView } from './plant-forms';

export const metadata: Metadata = { title: 'Tesisler' };

async function PlantsContent() {
  const { company, permissions, subscription } = await requireActiveCompany();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('plants')
    .select('id, code, name, address, city, district, phone, is_active')
    .eq('company_id', company.company_id)
    .order('is_active', { ascending: false })
    .order('name');
  if (error) return <Alert tone="error">Tesisler yüklenemedi.</Alert>;

  const plants = (data ?? []) as PlantView[];
  const canManage = permissions.has('plants.manage');
  const active = plants.filter((p) => p.is_active).length;
  const max = subscription?.max_plants ?? null;
  const atLimit = max !== null && active >= max;

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <CardHeader title="Tesis listesi" description={`${active} aktif tesis${max ? ` · planınız en fazla ${max} aktif tesise izin veriyor` : ''}`} />
        {plants.length === 0 ? (
          <p className="text-sm text-concrete-500">Henüz tesis yok.</p>
        ) : (
          <ul className="divide-y divide-concrete-200">
            {plants.map((p) => (
              <PlantRow key={p.id} plant={p} canManage={canManage} />
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <CardHeader title="Yeni tesis" description="Tesis, şube veya laboratuvar" />
        {!canManage ? (
          <Alert tone="info">Tesis eklemek için Şirket Yöneticisi yetkisi gerekir.</Alert>
        ) : atLimit ? (
          <Alert tone="warning">Planınızın tesis sınırına ulaştınız. Yeni tesis için bir tesisi arşivleyin veya planınızı yükseltin.</Alert>
        ) : (
          <NewPlantForm />
        )}
      </Card>
    </div>
  );
}

export default function PlantsPage() {
  return (
    <>
      <PageHeader title="Tesisler" description="Şirketinize bağlı tesis ve şubeler" />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <PlantsContent />
      </Suspense>
    </>
  );
}
