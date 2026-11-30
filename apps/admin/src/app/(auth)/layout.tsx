import Image from 'next/image';
import type { ReactNode } from 'react';

import { LocaleSwitcher } from '@/components/locale-switcher';
import { BrandMark, StrengthCurve } from '@/components/ui';
import { getT } from '@/lib/i18n';

const HIGHLIGHTS = [
  { title: 'auth.highlight1Title', note: 'auth.highlight1Note' },
  { title: 'auth.highlight2Title', note: 'auth.highlight2Note' },
  { title: 'auth.highlight3Title', note: 'auth.highlight3Note' },
] as const;

/**
 * Full-bleed photograph behind the whole page; the brand story sits on the
 * photo (desktop) and the form floats on a white card.
 */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const t = await getT();
  return (
    <div className="relative min-h-screen bg-graphite-950">
      <div className="fixed inset-0" aria-hidden="true">
        <Image
          src="/img/pompa-gunbatimi.webp"
          alt=""
          fill
          loading="eager"
          fetchPriority="high"
          sizes="100vw"
          className="object-cover object-[64%_center] lg:object-[30%_center]"
        />
        <div className="absolute inset-0 bg-linear-to-t from-graphite-950/70 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-linear-to-r from-graphite-950/65 via-graphite-950/10 to-transparent" />
        <StrengthCurve />
      </div>

      <div className="relative mx-auto grid min-h-screen max-w-7xl items-center gap-10 px-4 py-8 sm:px-8 lg:grid-cols-[1.1fr_minmax(0,28rem)] lg:gap-16 lg:py-12">
        <section className="flex min-h-[30vh] flex-col justify-between gap-6 text-white lg:h-full lg:min-h-0 lg:gap-10 lg:py-4">
          <div className="flex items-center justify-between gap-4">
            <BrandMark inverted />
            <LocaleSwitcher tone="dark" />
          </div>
          <p className="font-display max-w-xs text-2xl leading-tight font-bold lg:hidden">{t('auth.headline')}</p>
          <div className="hidden max-w-xl space-y-6 lg:block">
            <p className="text-sm font-medium text-accent-400">{t('common.appTagline')}</p>
            <h1 className="text-4xl leading-tight font-bold xl:text-5xl">{t('auth.headline')}</h1>
            <p className="text-base leading-7 text-concrete-200">
              {t('auth.intro')}
            </p>
            <ul className="grid grid-cols-3 gap-3">
              {HIGHLIGHTS.map((h) => (
                <li key={h.title} className="rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                  <span className="block text-sm font-semibold">{t(h.title)}</span>
                  <span className="mt-0.5 block text-xs text-cyan-300">{t(h.note)}</span>
                </li>
              ))}
            </ul>
          </div>
          <span className="hidden lg:block" aria-hidden="true" />
        </section>

        <main className="auth-glass w-full rounded-3xl bg-linear-to-b from-white/40 to-white/65 p-6 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.55)] ring-1 ring-white/60 backdrop-blur-[3px] backdrop-saturate-125 sm:p-8 lg:my-6">
          {children}
        </main>
      </div>
    </div>
  );
}
