'use client';

import { LOCALES, type Locale } from '@betoniq/shared';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { setLocaleAction } from '@/app/actions/locale';

import { useLocale, useT } from './i18n-provider';
import { cx } from './ui';

/** Two-letter TR / EN switch. `tone` matches a dark (photo) or light surface. */
export function LocaleSwitcher({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const current = useLocale();
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function choose(locale: Locale) {
    if (locale === current) return;
    startTransition(async () => {
      await setLocaleAction(locale);
      router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label={t('common.language')}
      className={cx(
        'inline-flex rounded-lg p-0.5 text-xs font-semibold',
        tone === 'dark' ? 'bg-white/10 ring-1 ring-white/20 backdrop-blur-sm' : 'bg-concrete-100 ring-1 ring-concrete-200',
        pending && 'opacity-60',
      )}
    >
      {LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          onClick={() => choose(locale)}
          aria-pressed={locale === current}
          disabled={pending}
          className={cx(
            'press rounded-md px-2.5 py-1 uppercase',
            locale === current
              ? tone === 'dark'
                ? 'bg-white text-graphite-950'
                : 'bg-white text-graphite-900 shadow-sm'
              : tone === 'dark'
                ? 'text-white/80 hover:text-white'
                : 'text-concrete-500 hover:text-graphite-900',
          )}
        >
          {locale}
        </button>
      ))}
    </div>
  );
}
