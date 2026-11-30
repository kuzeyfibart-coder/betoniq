import type { Metadata } from 'next';
import { Suspense } from 'react';

import { CrewArt, EmptyState, MixerArt } from '@/components/illustrations';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { NewPlantForm, PlantRow, type PlantView } from './plant-forms';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('plants.metaTitle') };
}

async function PlantsContent() {
  const [{ company, permissions, subscription }, t] = await Promise.all([requireActiveCompany(), getT()]);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('plants')
    .select('id, code, name, address, city, district, phone, is_active')
    .eq('company_id', company.company_id)
    .order('is_active', { ascending: false })
    .order('name');
  if (error) return <Alert tone="error">{t('plants.loadError')}</Alert>;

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
        title={t('plants.title')}
        description={t('plants.intro')}
        stats={[
          { label: t('plants.statActive'), value: active, suffix: max ? `/ ${max}` : undefined },
          { label: t('plants.statArchived'), value: archived },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t('plants.listTitle')} description={t('plants.listIntro')} />
          {plants.length === 0 ? (
            <EmptyState
              art={<MixerArt />}
              title={t('plants.emptyTitle')}
              text={canManage ? t('plants.emptyAdmin') : t('plants.emptyMember')}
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
          <CardHeader title={t('plants.newTitle')} description={t('plants.newIntro')} />
          {!canManage ? (
            <EmptyState art={<CrewArt />} title={t('team.adminRequiredTitle')} text={t('plants.adminRequired')} />
          ) : atLimit ? (
            <Alert tone="warning">{t('plants.limitReached')}</Alert>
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
