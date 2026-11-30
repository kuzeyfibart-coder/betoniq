import type { Metadata } from 'next';
import { Suspense } from 'react';

import { CrewArt, EmptyState, MixerArt } from '@/components/illustrations';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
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

  const archived = plants.length - active;

  return (
    <>
      <PageBand
        image="/img/mikser-santiye.jpg"
        imagePosition="object-[center_45%]"
        title="Tesisler"
        description="Hazır beton tesisleriniz, şubeleriniz ve laboratuvarlarınız. Numuneler ve kayıtlar tesise bağlı tutulur."
        stats={[
          { label: 'Aktif tesis', value: active, suffix: max ? `/ ${max}` : undefined },
          { label: 'Arşivde', value: archived },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Tesis listesi" description="Arşivlenen tesisin geçmiş kayıtları silinmez." />
          {plants.length === 0 ? (
            <EmptyState
              art={<MixerArt />}
              title="Henüz tesis yok"
              text={canManage ? 'Sağdaki formdan ilk tesisinizi ekleyin; numuneler ve kayıtlar tesise bağlı tutulur.' : 'Tesisleri şirket yöneticiniz ekler.'}
            />
          ) : (
            <ul className="divide-y divide-concrete-200">
              {plants.map((p) => (
                <PlantRow key={p.id} plant={p} canManage={canManage} />
              ))}
            </ul>
          )}
        </Card>
        <Card className="xl:sticky xl:top-24">
          <CardHeader title="Yeni tesis" description="Tesis, şube veya laboratuvar ekleyin." />
          {!canManage ? (
            <EmptyState art={<CrewArt />} title="Yönetici yetkisi gerekir" text="Tesis eklemek ve düzenlemek şirket yöneticisinin işidir." />
          ) : atLimit ? (
            <Alert tone="warning">Planınızın tesis sınırına ulaştınız. Yeni tesis için bir tesisi arşivleyin veya planınızı yükseltin.</Alert>
          ) : (
            <NewPlantForm />
          )}
        </Card>
      </div>
    </>
  );
}

export default function PlantsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <PlantsContent />
    </Suspense>
  );
}
