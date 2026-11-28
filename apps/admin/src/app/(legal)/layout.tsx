import Link from 'next/link';
import type { ReactNode } from 'react';

import { BrandMark } from '@/components/ui';

import { LEGAL } from './legal';

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-concrete-200">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link href="/login" aria-label="BetonIQ">
            <BrandMark />
          </Link>
          <nav className="flex gap-4 text-sm text-concrete-500">
            <Link href="/gizlilik" className="hover:text-graphite-900">Gizlilik</Link>
            <Link href="/kullanim-kosullari" className="hover:text-graphite-900">Koşullar</Link>
            <Link href="/kvkk" className="hover:text-graphite-900">KVKK</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div role="note" className="mb-8 rounded-md border border-accent-400/50 bg-accent-100 px-4 py-3 text-sm text-graphite-800">
          <strong>Taslak metin.</strong> Bu metin hukuki inceleme tamamlanana kadar taslaktır. Son güncelleme: {LEGAL.updatedAt}.
        </div>
        <article className="space-y-4 text-[15px] leading-7 text-graphite-800 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:text-graphite-900 [&_h2]:pt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-graphite-900 [&_li]:ml-5 [&_li]:list-disc">
          {children}
        </article>
        <p className="mt-12 border-t border-concrete-200 pt-6 text-sm text-concrete-500">
          Sorularınız için: <a href={`mailto:${LEGAL.contactEmail}`} className="text-accent-600 hover:underline">{LEGAL.contactEmail}</a>
        </p>
      </main>
    </div>
  );
}
