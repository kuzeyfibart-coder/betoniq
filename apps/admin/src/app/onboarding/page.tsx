import type { Metadata } from 'next';
import { Suspense } from 'react';

import { signOutAction } from '@/app/actions/auth';
import { SplitShell } from '@/components/split-shell';
import { Skeleton } from '@/components/ui';
import { requireUser } from '@/lib/auth';

import { OnboardingForm } from './onboarding-form';

export const metadata: Metadata = { title: 'Şirket kurulumu' };

async function Greeting() {
  const user = await requireUser();
  return <p className="mt-2 text-sm text-concrete-500">{user.email} ile oturum açtınız.</p>;
}

export default function OnboardingPage() {
  return (
    <SplitShell image="/img/mikser-oluk.jpg" imagePosition="object-[35%_center]" quote="İlk dökümünüzden itibaren her numune kayıt altında.">
      <div>
        <h1 className="text-3xl font-bold text-graphite-900">Şirketinizi kuralım</h1>
        <Suspense fallback={<Skeleton className="mt-2 h-4 w-48" />}>
          <Greeting />
        </Suspense>
      </div>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
        <OnboardingForm />
      </Suspense>
      <form action={signOutAction}>
        <button type="submit" className="text-sm font-medium text-concrete-500 hover:text-graphite-900">
          Farklı bir hesapla giriş yap
        </button>
      </form>
    </SplitShell>
  );
}
