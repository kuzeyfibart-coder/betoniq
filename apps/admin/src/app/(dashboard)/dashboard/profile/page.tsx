import { ROLE_LABELS } from '@betoniq/shared';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Card, CardHeader, PageHeader, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { DeleteAccountForm } from './delete-account';
import { ProfileForm } from './profile-form';

export const metadata: Metadata = { title: 'Profilim' };

async function ProfileContent() {
  const { user, company, companies } = await requireActiveCompany();
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, phone, job_title')
    .eq('id', user.id)
    .single();

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="Kişisel bilgiler" description="Adınız raporlarda ve kayıt geçmişinde görünür." />
        <ProfileForm
          initial={{ full_name: profile?.full_name ?? '', phone: profile?.phone ?? '', job_title: profile?.job_title ?? '' }}
        />
      </Card>
      <Card>
        <CardHeader title="Hesap" />
        <dl className="space-y-4 text-sm">
          <div>
            <dt className="text-xs uppercase tracking-wide text-concrete-500">E-posta</dt>
            <dd className="font-medium text-graphite-900">{user.email}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-concrete-500">Aktif şirketteki rolünüz</dt>
            <dd className="font-medium text-graphite-900">{ROLE_LABELS[company.role]}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-concrete-500">Üye olduğunuz şirketler</dt>
            <dd>
              <ul className="mt-1 space-y-1">
                {companies.map((c) => (
                  <li key={c.company_id} className="text-graphite-800">
                    {c.display_name ?? c.company_name} <span className="text-concrete-500">· {ROLE_LABELS[c.role]}</span>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>
      </Card>
      <Card className="border-red-200 lg:col-span-3">
        <CardHeader title="Hesabı sil" description="Bu işlem geri alınamaz." />
        <DeleteAccountForm />
      </Card>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <>
      <PageHeader title="Profilim" description="Kişisel bilgileriniz ve hesap ayrıntılarınız" />
      <Suspense fallback={<Skeleton className="h-80 w-full" />}>
        <ProfileContent />
      </Suspense>
    </>
  );
}
