import type { ReactNode } from 'react';

/**
 * Small brand illustrations for empty states (navy, cyan, lime on ice).
 * Drawn from the concrete trade so empty screens still say where you are.
 */

const NAVY = '#0d1b2a';
const NAVY_SOFT = '#1b3a5c';
const CYAN = '#21c4c4';
const LIME = '#c8f04a';
const ICE = '#dbe5ec';

/** Ready-mix truck with a striped drum. */
export function MixerArt() {
  return (
    <svg viewBox="0 0 200 120" className="h-full w-full" aria-hidden="true">
      <ellipse cx="100" cy="106" rx="86" ry="6" fill={ICE} />
      <path d="M22 84h120v10H22z" fill={NAVY_SOFT} />
      <g transform="rotate(-12 82 58)">
        <ellipse cx="82" cy="58" rx="46" ry="26" fill={NAVY} />
        <path d="M52 40c10 12 10 28 0 38M70 34c10 14 10 34 0 48M88 33c10 14 10 36 0 50M106 36c8 12 8 30 0 44" stroke={CYAN} strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
      <path d="M142 56h22l14 18v20h-36z" fill={NAVY} />
      <path d="M148 61h14l9 12h-23z" fill={CYAN} opacity="0.85" />
      <circle cx="48" cy="96" r="10" fill={NAVY} />
      <circle cx="48" cy="96" r="4" fill={ICE} />
      <circle cx="80" cy="96" r="10" fill={NAVY} />
      <circle cx="80" cy="96" r="4" fill={ICE} />
      <circle cx="160" cy="96" r="10" fill={NAVY} />
      <circle cx="160" cy="96" r="4" fill={ICE} />
      <path d="M128 34l14-8" stroke={LIME} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Cylinder and cube specimens on a curing shelf. */
export function SpecimensArt() {
  return (
    <svg viewBox="0 0 200 120" className="h-full w-full" aria-hidden="true">
      <ellipse cx="100" cy="106" rx="86" ry="6" fill={ICE} />
      <rect x="24" y="92" width="152" height="8" rx="2" fill={NAVY_SOFT} />
      {[40, 74, 108].map((x) => (
        <g key={x}>
          <path d={`M${x} 34v54c0 4 7 7 15 7s15-3 15-7V34`} fill={NAVY} />
          <ellipse cx={x + 15} cy="34" rx="15" ry="6" fill={CYAN} />
        </g>
      ))}
      <rect x="142" y="58" width="30" height="34" rx="3" fill={NAVY} />
      <path d="M142 66h30" stroke={CYAN} strokeWidth="3" />
      <path d="M44 22l12-8 10 6 14-10" stroke={LIME} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Two hard hats and a clipboard: the crew. */
export function CrewArt() {
  return (
    <svg viewBox="0 0 200 120" className="h-full w-full" aria-hidden="true">
      <ellipse cx="100" cy="106" rx="86" ry="6" fill={ICE} />
      <path d="M30 92a30 30 0 0 1 60 0z" fill={CYAN} />
      <rect x="24" y="90" width="72" height="8" rx="4" fill={NAVY} />
      <path d="M60 62v10" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
      <path d="M96 84a26 26 0 0 1 52 0z" fill={NAVY} />
      <rect x="90" y="82" width="64" height="8" rx="4" fill={NAVY_SOFT} />
      <rect x="146" y="30" width="34" height="46" rx="4" fill={NAVY} />
      <rect x="155" y="25" width="16" height="9" rx="2" fill={CYAN} />
      <path d="m154 54 6 6 12-14" stroke={LIME} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function EmptyState({ art, title, text, children }: { art: ReactNode; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-concrete-50 px-6 py-8 text-center">
      <div className="h-24 w-40">{art}</div>
      <p className="mt-4 font-semibold text-graphite-900">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-concrete-500">{text}</p>
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
