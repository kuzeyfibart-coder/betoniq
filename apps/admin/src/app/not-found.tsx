import Link from 'next/link';

import { BrandMark } from '@/components/ui';
import { getT } from '@/lib/i18n';

export default async function NotFound() {
  const t = await getT();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <BrandMark />
      <div>
        <h1 className="text-2xl font-bold text-graphite-900">{t('common.notFoundTitle')}</h1>
        <p className="mt-2 text-sm text-concrete-500">{t('common.notFoundText')}</p>
      </div>
      <Link href="/dashboard" className="rounded-md bg-accent-500 px-4 py-2 text-sm font-semibold text-graphite-950 hover:bg-accent-600">
        {t('common.notFoundAction')}
      </Link>
    </main>
  );
}
