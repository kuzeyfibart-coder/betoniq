import type { CompanyMember } from '@betoniq/shared';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Alert, Card, CardHeader, PageHeader, Skeleton } from '@/components/ui';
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

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <CardHeader
          title="Ekip üyeleri"
          description={`${activeCount} aktif / davetli kullanıcı${max ? ` · planınız en fazla ${max} kullanıcıya izin veriyor` : ''}`}
        />
        <ul className="divide-y divide-concrete-200">
          {list.map((m) => (
            <MemberRow key={m.membership_id} member={m} plants={plants ?? []} canManage={canManage} isSelf={m.user_id === user.id} />
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Personel davet et" description="Davet edilen kişi e-postasındaki bağlantıyla hesabını oluşturur." />
        {canManage ? (
          <InviteForm plants={plants ?? []} />
        ) : (
          <Alert tone="info">Personel davet etmek için Şirket Yöneticisi yetkisi gerekir.</Alert>
        )}
      </Card>
    </div>
  );
}

export default function TeamPage() {
  return (
    <>
      <PageHeader title="Ekip" description="Kullanıcılar, roller ve tesis erişimleri" />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <TeamContent />
      </Suspense>
    </>
  );
}
