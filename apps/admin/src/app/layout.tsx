import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';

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
  description: 'Betonunuzun zekâsı. Hazır beton tesisleri ve bağımsız laboratuvarlar için beton kalite yönetim platformu.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${inter.variable} ${spaceGrotesk.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
