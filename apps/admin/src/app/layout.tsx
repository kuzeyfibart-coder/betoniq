import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import { Suspense } from 'react';

import { I18nProvider } from '@/components/i18n-provider';
import { getLocale } from '@/lib/i18n';

import './globals.css';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin', 'latin-ext'], // latin-ext: Turkish characters (ğ, ş, ı, İ ...)
});

const spaceGrotesk = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
});

export const metadata: Metadata = {
  title: { default: 'BetonIQ', template: '%s · BetonIQ' },
  description: 'BetonIQ: concrete quality management for ready-mix plants and laboratories. Beton kalite yönetim platformu.',
  robots: { index: false, follow: false },
};

/** Resolves the visitor's language (cookie / Accept-Language) for the whole tree. */
async function LocaleRoot({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${inter.variable} ${spaceGrotesk.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <Suspense fallback={null}>
          <LocaleRoot>{children}</LocaleRoot>
        </Suspense>
      </body>
    </html>
  );
}
