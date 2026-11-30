/**
 * BetonIQ icon set (24px grid, inline SVG, no icon font).
 * Domain icons are drawn from the concrete trade - cylinder specimen, compression
 * press, aggregate pile, slump cone, batching plant - in a duotone style: a
 * currentColor outline plus a soft fill (the `fill` layer at low opacity).
 */
import type { ReactNode, SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function Base({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      width={20}
      height={20}
      {...props}
    >
      {children}
    </svg>
  );
}

/** Soft duotone fill layer (no stroke). */
function Fill({ d }: { d: string }) {
  return <path d={d} fill="currentColor" fillOpacity={0.2} stroke="none" />;
}

export const Icons = {
  dashboard: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M3 4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z" />
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </Base>
  ),
  /** Cylinder specimen beside a cube specimen. */
  sample: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M4 6.5c0-1.1 1.8-2 4-2s4 .9 4 2V18c0 1.1-1.8 2-4 2s-4-.9-4-2Z" />
      <ellipse cx="8" cy="6.5" rx="4" ry="2" />
      <path d="M4 6.5V18c0 1.1 1.8 2 4 2s4-.9 4-2V6.5" />
      <rect x="14.5" y="13" width="6" height="7" rx="0.8" />
    </Base>
  ),
  /** Compression press: frame, platens and a cube specimen. */
  lab: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M9.5 11.5h5v5h-5Z" />
      <path d="M4 21V5M20 21V5M3 4h18M3 21h18" />
      <path d="M8 8h8M12 4v4" />
      <rect x="9.5" y="11.5" width="5" height="5" rx="0.5" />
      <path d="M8 18.5h8" />
    </Base>
  ),
  /** Aggregate pile. */
  aggregate: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M2.5 20 9 9.5l3 4 2.5-3.5L21.5 20Z" />
      <path d="M2.5 20 9 9.5l3 4 2.5-3.5L21.5 20Z" />
      <circle cx="8" cy="17" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="12.5" cy="17.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="16" cy="16" r="0.9" fill="currentColor" stroke="none" />
    </Base>
  ),
  /** Slump cone with a measuring rod. */
  field: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M8.5 6h5l3 13h-11Z" />
      <path d="M8.5 6h5l3 13h-11Z" />
      <path d="M3.5 19h17M7.5 3.5h7" />
      <path d="M20 4v11M18.5 7h1.5M18.5 10h1.5M18.5 13h1.5" />
    </Base>
  ),
  quality: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M12 3 4 6v6c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V6Z" />
      <path d="M12 3 4 6v6c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V6l-8-3Z" />
      <path d="m9 12 2 2 4-4" />
    </Base>
  ),
  /** Report sheet with a rising strength line. */
  report: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5Z" />
      <path d="M14 3v5h5" />
      <path d="m8.5 17 2.5-3 2 1.5 2.5-3.5" />
    </Base>
  ),
  /** Clipboard with a tick: manual tracking. */
  ebis: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M5 6a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1Z" />
      <rect x="5" y="5" width="14" height="16" rx="1.5" />
      <path d="M9 3.5h6v3H9Z" />
      <path d="m9 14 2 2 4-4.5" />
    </Base>
  ),
  settings: (p: IconProps) => (
    <Base {...p}>
      <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity={0.2} />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </Base>
  ),
  user: (p: IconProps) => (
    <Base {...p}>
      <circle cx="12" cy="8" r="4" fill="currentColor" fillOpacity={0.2} />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </Base>
  ),
  /** Two people wearing hard hats. */
  team: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M5.5 9a3.5 3.5 0 0 1 7 0Z" />
      <path d="M5.5 9a3.5 3.5 0 0 1 7 0ZM4.5 9h9" />
      <path d="M6.5 10.5a2.5 2.5 0 0 0 5 0" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <path d="M15.5 7.5a3 3 0 0 1 4.5 2.6M16.5 13a5.5 5.5 0 0 1 4.5 6" />
    </Base>
  ),
  /** Ready-mix batching plant: silo, mixer tower and conveyor. */
  plant: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M4 4.5a2 2 0 0 1 4 0V13l-2 2.5L4 13Z" />
      <path d="M4 4.5a2 2 0 0 1 4 0V13l-2 2.5L4 13Z" />
      <path d="M6 15.5V21M2.5 21h19" />
      <path d="M13 21V10h6v11M13 14h6" />
      <path d="M8 9.5 13 12" />
    </Base>
  ),
  card: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M2.5 7a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v3h-19Z" />
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M2.5 10h19M6.5 15h4" />
    </Base>
  ),
  menu: (p: IconProps) => (
    <Base {...p}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </Base>
  ),
  close: (p: IconProps) => (
    <Base {...p}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Base>
  ),
  swap: (p: IconProps) => (
    <Base {...p}>
      <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
    </Base>
  ),
  logout: (p: IconProps) => (
    <Base {...p}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </Base>
  ),
  check: (p: IconProps) => (
    <Base {...p}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Base>
  ),
  arrowRight: (p: IconProps) => (
    <Base {...p}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Base>
  ),
  /** Stacked test sieves */
  sieve: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M4 15h16v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
      <path d="M4 5h16v4H4zM4 10h16v4H4zM4 15h16v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
      <path d="M8 7h.01M12 7h.01M16 7h.01M10 12h.01M14 12h.01" strokeWidth={2.2} />
    </Base>
  ),
  /** Dye drop (methylene blue) */
  drop: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M12 3c3.5 4.2 6 7.6 6 10.5a6 6 0 0 1-12 0C6 10.6 8.5 7.2 12 3Z" />
      <path d="M12 3c3.5 4.2 6 7.6 6 10.5a6 6 0 0 1-12 0C6 10.6 8.5 7.2 12 3Z" />
      <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" />
    </Base>
  ),
  plus: (p: IconProps) => (
    <Base {...p}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  ),
} as const;

export type IconName = keyof typeof Icons;
