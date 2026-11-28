import { COMPANY_TYPE_LABELS, ROLE_LABELS } from '@betoniq/shared';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { signOutAction } from '@/app/actions/auth';
import { selectCompanyAction } from '@/app/actions/company';
import { BrandMark, Card, Skeleton } from '@/components/ui';
import { getMyCompanies, requireUser } from '@/lib/auth';

export const metadata: Metadata = { title: 'Şirket seçimi' };

async function CompanyList() {
  const user = await requireUser();
  const companies = await getMyCompanies();

  if (companies.length === 0) {
    return (
      <Card>
        <h2 className="text-base font-semibold text-graphite-900">Erişebileceğiniz bir şirket yok</h2>
        <p className="mt-2 text-sm text-concrete-500">
          {user.email} hesabı henüz bir şirkete eklenmemiş ya da üyeliğiniz devre dışı bırakılmış. Lütfen şirket yöneticinizle iletişime
          geçin.
        </p>
      </Card>
    );
  }

  return (
    <ul className="space-y-3">
      {companies.map((c) => (
        <li key={c.company_id}>
          <form action={selectCompanyAction}>
            <input type="hidden" name="companyId" value={c.company_id} />
            <button
              type="submit"
              className="group flex w-full items-center gap-4 overflow-hidden rounded-lg border border-concrete-200 bg-white text-left shadow-sm transition hover:border-accent-500 hover:shadow"
            >
              <span className="w-1.5 self-stretch bg-accent-500" aria-hidden="true" />
              <span className="flex-1 py-4">
                <span className="block font-semibold text-graphite-900">{c.display_name ?? c.company_name}</span>
                <span className="block text-sm text-concrete-500">
                  {COMPANY_TYPE_LABELS[c.company_type]} · {ROLE_LABELS[c.role]}
                </span>
              </span>
              <span className="px-5 text-2xl text-concrete-400 group-hover:text-accent-600" aria-hidden="true">
                ›
              </span>
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}

export default function SelectCompanyPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <BrandMark />
        <div>
          <h1 className="text-2xl font-bold text-graphite-900">Şirket seçin</h1>
          <p className="mt-1 text-sm text-concrete-500">Çalışmak istediğiniz şirketi seçin. Daha sonra üst menüden değiştirebilirsiniz.</p>
        </div>
        <Suspense
          fallback={
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          }
        >
          <CompanyList />
        </Suspense>
        <form action={signOutAction}>
          <button type="submit" className="text-sm font-medium text-concrete-500 hover:text-graphite-900">
            Farklı bir hesapla giriş yap
          </button>
        </form>
      </div>
    </main>
  );
}
