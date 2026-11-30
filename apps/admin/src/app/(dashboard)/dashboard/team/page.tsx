import type { CompanyMember } from '@betoniq/shared';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { CrewArt, EmptyState } from '@/components/illustrations';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { InviteForm, MemberRow } from './team-forms';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('team.metaTitle') };
}

async function TeamContent() {
  const [{ user, company, permissions, subscription }, t] = await Promise.all([requireActiveCompany(), getT()]);
  const supabase = await createSupabaseServerClient();
  const [{ data: members, error }, { data: plants }] = await Promise.all([
    supabase.rpc('company_members', { p_company_id: company.company_id }),
    supabase.from('plants').select('id, name, code').eq('company_id', company.company_id).eq('is_active', true).order('name'),
  ]);
  if (error) return <Alert tone="error">{t('team.loadError')}</Alert>;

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
        title={t('team.title')}
        description={t('team.intro')}
        stats={[
          { label: t('team.statUsers'), value: activeCount, suffix: max ? `/ ${max}` : undefined },
          { label: t('team.statPending'), value: invited },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t('team.membersTitle')} description={t('team.membersIntro')} />
          <ul className="divide-y divide-concrete-200">
            {list.map((m) => (
              <MemberRow key={m.membership_id} member={m} plants={plants ?? []} canManage={canManage} isSelf={m.user_id === user.id} />
            ))}
          </ul>
          {list.length <= 1 ? (
            <div className="mt-6">
              <EmptyState
                art={<CrewArt />}
                title={t('team.emptyTitle')}
                text={canManage ? t('team.emptyAdmin') : t('team.emptyMember')}
              />
            </div>
          ) : null}
        </Card>
        <Card className="xl:sticky xl:top-24">
          <CardHeader title={t('team.inviteTitle')} description={t('team.inviteIntro')} />
          {canManage ? (
            <InviteForm plants={plants ?? []} />
          ) : (
            <EmptyState art={<CrewArt />} title={t('team.adminRequiredTitle')} text={t('team.adminRequiredInvite')} />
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
