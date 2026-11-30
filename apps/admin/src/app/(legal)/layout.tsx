import Link from 'next/link';
import type { ReactNode } from 'react';

import { LocaleSwitcher } from '@/components/locale-switcher';
import { BrandMark } from '@/components/ui';
import { getLocale, getT } from '@/lib/i18n';

import { LEGAL } from './legal';

export default async function LegalLayout({ children }: { children: ReactNode }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-concrete-200">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link href="/login" aria-label="BetonIQ">
            <BrandMark />
          </Link>
          <nav className="flex items-center gap-4 text-sm text-concrete-500">
            <Link href="/gizlilik" className="hover:text-graphite-900">{t('legal.privacy')}</Link>
            <Link href="/kullanim-kosullari" className="hover:text-graphite-900">{t('legal.terms')}</Link>
            <Link href="/kvkk" className="hover:text-graphite-900">{t('legal.kvkk')}</Link>
            <LocaleSwitcher />
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div role="note" className="mb-8 rounded-md border border-accent-400/50 bg-accent-100 px-4 py-3 text-sm text-graphite-800">
          <strong>{t('legal.draftTitle')}</strong> {t('legal.draftText', { date: LEGAL.updatedAt[locale] })}
        </div>
        <article className="space-y-4 text-[15px] leading-7 text-graphite-800 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:text-graphite-900 [&_h2]:pt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-graphite-900 [&_li]:ml-5 [&_li]:list-disc">
          {children}
        </article>
        <p className="mt-12 border-t border-concrete-200 pt-6 text-sm text-concrete-500">
          {t('legal.questions')} <a href={`mailto:${LEGAL.contactEmail}`} className="text-accent-600 hover:underline">{LEGAL.contactEmail}</a>
        </p>
      </main>
    </div>
  );
}
