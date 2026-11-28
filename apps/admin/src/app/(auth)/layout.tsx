import type { ReactNode } from 'react';

import { BrandMark } from '@/components/ui';

/** Split layout: industrial brand panel (desktop) + form column. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="bg-concrete-texture relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <BrandMark inverted />
        <div className="max-w-md space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-400">Beton Kalite Yönetimi</p>
          <h1 className="text-4xl font-bold leading-tight">Numuneden rapora, tüm kalite süreciniz tek platformda.</h1>
          <p className="text-concrete-400">
            Hazır beton tesisleri ve bağımsız laboratuvarlar için numune takibi, laboratuvar sonuçları, saha kontrolü ve DÖF yönetimi.
          </p>
        </div>
        <div className="flex gap-1.5" aria-hidden="true">
          <span className="h-1.5 w-12 rounded-full bg-accent-500" />
          <span className="h-1.5 w-6 rounded-full bg-graphite-700" />
          <span className="h-1.5 w-6 rounded-full bg-graphite-700" />
        </div>
        <div className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full border-[40px] border-graphite-800/70" />
      </aside>
      <main className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <BrandMark />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
