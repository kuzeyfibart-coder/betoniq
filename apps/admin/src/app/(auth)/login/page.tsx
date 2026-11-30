import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Skeleton } from '@/components/ui';
import { getT } from '@/lib/i18n';

import { LoginForm } from './login-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('auth.loginMetaTitle') };
}

export default async function LoginPage() {
  const t = await getT();
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-graphite-900">{t('auth.loginTitle')}</h2>
        <p className="mt-1 text-sm text-concrete-500">{t('auth.loginIntro')}</p>
      </div>
      {/* useSearchParams (next / error) requires a Suspense boundary */}
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
