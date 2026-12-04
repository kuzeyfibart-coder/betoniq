import Link from 'next/link';
import type { ReactNode } from 'react';

import { LocaleSwitcher } from '@/components/locale-switcher';
import { BrandMark } from '@/components/ui';
import { getLocale, getT } from '@/lib/i18n';

import { LEGAL } from './legal';

export default async function LegalLayout({ children }: { children: ReactNode }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link href="/login" aria-label="BetonIQ">
            <BrandMark />
          </Link>
          <nav className="flex items-center gap-4 text-sm text-ink-soft">
            <Link href="/gizlilik" className="hover:text-ink">{t('legal.privacy')}</Link>
            <Link href="/kullanim-kosullari" className="hover:text-ink">{t('legal.terms')}</Link>
            <Link href="/kvkk" className="hover:text-ink">{t('legal.kvkk')}</Link>
            <LocaleSwitcher />
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div role="note" className="mb-8 rounded-md border border-accent-400/50 bg-accent-soft px-4 py-3 text-sm text-ink">
          <strong>{t('legal.draftTitle')}</strong> {t('legal.draftText', { date: LEGAL.updatedAt[locale] })}
        </div>
        <article className="space-y-4 text-[15px] leading-7 text-ink [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:text-ink [&_h2]:pt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc">
          {children}
        </article>
        <p className="mt-12 border-t border-line pt-6 text-sm text-ink-soft">
          {t('legal.questions')} <a href={`mailto:${LEGAL.contactEmail}`} className="text-link hover:underline">{LEGAL.contactEmail}</a>
        </p>
      </main>
    </div>
  );
}
