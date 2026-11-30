import type { CompanyMember } from '@betoniq/shared';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { CrewArt, EmptyState } from '@/components/illustrations';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { InviteForm, MemberRow } from './team-forms';

export const metadata: Metadata = { title: 'Ekip' };

async function TeamContent() {
  const { user, company, permissions, subscription } = await requireActiveCompany();
  const supabase = await createSupabaseServerClient();
  const [{ data: members, error }, { data: plants }] = await Promise.all([
    supabase.rpc('company_members', { p_company_id: company.company_id }),
    supabase.from('plants').select('id, name, code').eq('company_id', company.company_id).eq('is_active', true).order('name'),
  ]);
  if (error) return <Alert tone="error">Ekip listesi yüklenemedi.</Alert>;

  const list = (members ?? []) as CompanyMember[];
  const canManage = permissions.has('members.manage');
  const activeCount = list.filter((m) => m.status !== 'disabled').length;
  const max = subscription?.max_members ?? null;

  const invited = list.filter((m) => m.status === 'invited').length;

  return (
    <>
      <PageBand
        image="/img/ayak-doseme.webp"
        imagePosition="object-[center_40%]"
        title="Ekip"
        description="Kimin hangi role ve hangi tesise erişimi olduğunu buradan yönetin. Davet edilen kişi e-postasındaki bağlantıyla katılır."
        stats={[
          { label: 'Kullanıcı', value: activeCount, suffix: max ? `/ ${max}` : undefined },
          { label: 'Bekleyen davet', value: invited },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Ekip üyeleri" description="Erişimi kapatılan kişilerin geçmiş kayıtlardaki adı korunur." />
          <ul className="divide-y divide-concrete-200">
            {list.map((m) => (
              <MemberRow key={m.membership_id} member={m} plants={plants ?? []} canManage={canManage} isSelf={m.user_id === user.id} />
            ))}
          </ul>
          {list.length <= 1 ? (
            <div className="mt-6">
              <EmptyState
                art={<CrewArt />}
                title="Henüz ekip arkadaşınız yok"
                text={canManage ? 'Laborant, saha teknisyeni ve kalite sorumlusunu davet edin; her biri kendi yetkisiyle çalışır.' : 'Ekip arkadaşlarınızı şirket yöneticiniz davet eder.'}
              />
            </div>
          ) : null}
        </Card>
        <Card className="xl:sticky xl:top-24">
          <CardHeader title="Personel davet et" description="Davet 7 gün geçerlidir. Kabul edilene kadar şirket verisine erişim olmaz." />
          {canManage ? (
            <InviteForm plants={plants ?? []} />
          ) : (
            <EmptyState art={<CrewArt />} title="Yönetici yetkisi gerekir" text="Personel davet etmek şirket yöneticisinin işidir." />
          )}
        </Card>
      </div>
    </>
  );
}

export default function TeamPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <TeamContent />
    </Suspense>
  );
}
