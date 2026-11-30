import Image from 'next/image';
import type { ReactNode } from 'react';

import { BrandMark, StrengthCurve } from './ui';

/**
 * Full-page split used outside the dashboard (company set-up, company choice):
 * a concrete photograph with the strength curve on the left, the task on the right.
 */
export function SplitShell({
  image,
  imagePosition = 'object-center',
  quote,
  children,
}: {
  image: string;
  imagePosition?: string;
  /** One short line set large over the photograph. */
  quote: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[0.9fr_1.1fr]">
      <aside className="sticky top-0 hidden h-screen overflow-hidden bg-graphite-950 text-white lg:block">
        <Image src={image} alt="" fill loading="eager" sizes="45vw" className={`object-cover ${imagePosition}`} />
        <div className="absolute inset-0 bg-linear-to-t from-graphite-950 via-graphite-950/55 to-graphite-950/20" />
        <div className="relative flex h-full flex-col justify-between p-10 pb-20">
          <BrandMark inverted />
          <p className="font-display max-w-sm text-3xl leading-tight font-bold">{quote}</p>
        </div>
        <StrengthCurve />
      </aside>
      <main className="flex justify-center px-4 py-10 sm:px-8 lg:py-16">
        <div className="w-full max-w-xl space-y-6">
          <div className="lg:hidden">
            <BrandMark />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

/** Numbered step heading for genuinely sequential forms. */
export function StepHeading({ step, title, description }: { step: number; title: string; description?: string }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="font-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-graphite-900 text-sm font-bold text-accent-400">
        {step}
      </span>
      <div>
        <h2 className="text-lg font-bold text-graphite-900">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-concrete-500">{description}</p> : null}
      </div>
    </div>
  );
}
