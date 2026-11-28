import Link from 'next/link';

import { BrandMark } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <BrandMark />
      <div>
        <h1 className="text-2xl font-bold text-graphite-900">Sayfa bulunamadı</h1>
        <p className="mt-2 text-sm text-concrete-500">Aradığınız sayfa taşınmış veya hiç var olmamış olabilir.</p>
      </div>
      <Link href="/dashboard" className="rounded-md bg-accent-500 px-4 py-2 text-sm font-semibold text-graphite-950 hover:bg-accent-600">
        Panele dön
      </Link>
    </main>
  );
}
