import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Skeleton } from '@/components/ui';

import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Giriş' };

export default function LoginPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-graphite-900">Giriş yap</h2>
        <p className="mt-1 text-sm text-concrete-500">Yönetim paneline erişmek için hesabınızla giriş yapın.</p>
      </div>
      {/* useSearchParams (next / error) requires a Suspense boundary */}
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
