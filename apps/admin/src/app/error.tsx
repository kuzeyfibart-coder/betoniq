'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

import { useT } from '@/components/i18n-provider';
import { BrandMark } from '@/components/ui';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <BrandMark />
      <div>
        <h1 className="text-2xl font-bold text-ink">{t('errors.title')}</h1>
        <p className="mt-2 max-w-md text-sm text-ink-soft">{t('errors.text')}</p>
      </div>
      <button type="button" onClick={reset} className="rounded-md bg-accent-500 px-4 py-2 text-sm font-semibold text-page hover:bg-accent-400">
        {t('errors.retry')}
      </button>
    </main>
  );
}