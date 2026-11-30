import type { Metadata } from 'next';
import { Suspense } from 'react';

import { signOutAction } from '@/app/actions/auth';
import { SplitShell } from '@/components/split-shell';
import { Skeleton } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';

import { OnboardingForm } from './onboarding-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('onboarding.metaTitle') };
}

async function Greeting() {
  const [user, t] = await Promise.all([requireUser(), getT()]);
  return <p className="mt-2 text-sm text-concrete-500">{t('onboarding.signedInAs', { email: user.email ?? '' })}</p>;
}

export default async function OnboardingPage() {
  const t = await getT();
  return (
    <SplitShell image="/img/mikser-oluk.jpg" imagePosition="object-[35%_center]" quote={t('onboarding.quote')}>
      <div>
        <h1 className="text-3xl font-bold text-graphite-900">{t('onboarding.title')}</h1>
        <Suspense fallback={<Skeleton className="mt-2 h-4 w-48" />}>
          <Greeting />
        </Suspense>
      </div>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
        <OnboardingForm />
      </Suspense>
      <form action={signOutAction}>
        <button type="submit" className="text-sm font-medium text-concrete-500 hover:text-graphite-900">
          {t('common.signInOther')}
        </button>
      </form>
    </SplitShell>
  );
}
