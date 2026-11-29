import Image from 'next/image';
import type { ReactNode } from 'react';

import { BrandMark } from '@/components/ui';

const HIGHLIGHTS = [
  { title: 'Numune takibi', note: 'Döküm anından kırıma' },
  { title: 'Kırım sonuçları', note: 'TS EN 12390-3' },
  { title: 'Uygunluk', note: 'TS EN 206' },
];

/** Split layout: full-bleed concrete photo panel (desktop) + form column. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-graphite-950 text-white lg:block">
        <Image
          src="/img/pompa-gunbatimi.webp"
          alt="Gün batımında beton pompası ile döküm yapan ekip"
          fill
          loading="eager"
          sizes="55vw"
          className="object-cover object-[35%_center]"
        />
        <div className="absolute inset-0 bg-linear-to-t from-graphite-950 via-graphite-950/60 to-graphite-950/5" />
        <div className="absolute inset-0 bg-linear-to-r from-graphite-950/70 via-graphite-950/20 to-transparent" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <BrandMark inverted />
          <div className="max-w-lg space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent-400">Betonunuzun zekâsı</p>
            <h1 className="text-4xl leading-tight font-bold xl:text-5xl">Numuneden rapora, tüm kalite süreciniz tek platformda.</h1>
            <p className="text-base leading-7 text-concrete-200">
              Hazır beton tesisleri ve laboratuvarlar için numune, kırım, saha ve DÖF takibi. Her sonuç standardına dayanır.
            </p>
            <ul className="grid grid-cols-3 gap-3">
              {HIGHLIGHTS.map((h) => (
                <li key={h.title} className="rounded-lg border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                  <span className="block text-sm font-semibold">{h.title}</span>
                  <span className="mt-0.5 block text-xs text-cyan-300">{h.note}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[11px] text-white/45">Fotoğraf: Yuheng Ouyang · Unsplash</p>
        </div>
      </aside>

      <div className="flex flex-col">
        {/* Phones / tablets: photo banner instead of the side panel */}
        <div className="relative h-44 overflow-hidden bg-graphite-950 lg:hidden">
          <Image
            src="/img/pompa-gunbatimi.webp"
            alt=""
            fill
            loading="eager"
            sizes="100vw"
            className="object-cover object-[40%_center]"
          />
          <div className="absolute inset-0 bg-linear-to-t from-graphite-950/90 to-graphite-950/10" />
          <div className="absolute bottom-4 left-4 sm:left-8">
            <BrandMark inverted />
          </div>
        </div>
        <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>
    </div>
  );
}
