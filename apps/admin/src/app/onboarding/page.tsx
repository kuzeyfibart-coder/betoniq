import type { Metadata } from 'next';
import { Suspense } from 'react';

import { signOutAction } from '@/app/actions/auth';
import { BrandMark, Skeleton } from '@/components/ui';
import { requireUser } from '@/lib/auth';

import { OnboardingForm } from './onboarding-form';

export const metadata: Metadata = { title: 'Şirket kurulumu' };

async function Greeting() {
  const user = await requireUser();
  return <p className="mt-1 text-sm text-concrete-500">{user.email} ile oturum açtınız.</p>;
}

export default function OnboardingPage() {
  return (
    <main className="flex min-h-screen justify-center px-4 py-12">
      <div className="w-full max-w-2xl space-y-6">
        <BrandMark />
        <div>
          <h1 className="text-2xl font-bold text-graphite-900">Şirketinizi kuralım</h1>
          <Suspense fallback={<Skeleton className="mt-2 h-4 w-48" />}>
            <Greeting />
          </Suspense>
        </div>
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <OnboardingForm />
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
