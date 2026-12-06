import Image from 'next/image';
import type { ComponentProps, ReactNode } from 'react';

import { BrandCube } from './brand-cube';

export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function Card({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cx('rounded-2xl border border-line bg-surface p-6', className)}>
      {children}
    </section>
  );
}

export function CardHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div>
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {description ? <p className="mt-1 text-sm text-ink-soft">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
        {description ? <p className="mt-1 text-sm text-ink-soft">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}

const buttonVariants = {
  primary: 'bg-accent-500 text-page hover:bg-accent-400 disabled:bg-accent-400',
  secondary: 'border border-line bg-surface text-ink hover:bg-surface-hover',
  dark: 'bg-graphite-900 text-white hover:bg-graphite-800',
  ghost: 'text-ink-soft hover:bg-surface-hover',
} as const;

export function Button({
  variant = 'primary',
  className,
  ...props
}: ComponentProps<'button'> & { variant?: keyof typeof buttonVariants }) {
  return (
    <button
      className={cx(
        'press inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-70',
        buttonVariants[variant],
        className,
      )}
      {...props}
    />
  );
}

type FieldProps = {
  label: string;
  name: string;
  error?: string | undefined;
  hint?: string;
  children?: ReactNode;
};

export function Field({ label, name, error, hint, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-ink-soft">{hint}</p>
      ) : null}
    </div>
  );
}

const inputBase =
  'block w-full rounded-md border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted shadow-sm transition-colors focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/30 disabled:bg-surface-alt disabled:text-ink-muted';

export function Input({ invalid, className, ...props }: ComponentProps<'input'> & { invalid?: boolean }) {
  return (
    <input
      id={props.name}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? `${props.name}-error` : undefined}
      className={cx(inputBase, 'h-10', invalid ? 'border-red-500' : 'border-line', className)}
      {...props}
    />
  );
}

export function Textarea({ invalid, className, ...props }: ComponentProps<'textarea'> & { invalid?: boolean }) {
  return (
    <textarea
      id={props.name}
      aria-invalid={invalid || undefined}
      className={cx(inputBase, 'py-2', invalid ? 'border-red-500' : 'border-line', className)}
      {...props}
    />
  );
}

export function Alert({ tone, children }: { tone: 'error' | 'success' | 'info' | 'warning'; children: ReactNode }) {
  const tones = {
    error: 'border-danger/40 bg-danger-soft text-danger',
    success: 'border-success/40 bg-success-soft text-success',
    info: 'border-ink-soft/40 bg-surface-alt text-ink-soft',
    warning: 'border-accent-400/50 bg-accent-soft text-ink',
  } as const;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cx('rounded-md border px-4 py-3 text-sm', tones[tone])}>
      {children}
    </div>
  );
}

const badgeTones = {
  accent: { pill: 'bg-accent-soft text-link', dot: 'bg-accent-500' },
  success: { pill: 'bg-success-soft text-success', dot: 'bg-emerald-500' },
  warning: { pill: 'bg-warning-soft text-warning', dot: 'bg-amber-500' },
  neutral: { pill: 'bg-surface-alt text-ink-soft', dot: 'bg-concrete-400' },
  danger: { pill: 'bg-danger-soft text-danger', dot: 'bg-red-500' },
} as const;

export function Badge({ children, tone = 'accent' }: { children: ReactNode; tone?: keyof typeof badgeTones }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium', badgeTones[tone].pill)}>
      <span className={cx('h-1.5 w-1.5 rounded-full', badgeTones[tone].dot)} aria-hidden="true" />
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-md bg-surface-hover', className)} />;
}

/** BetonIQ app icon: cylinder specimen + rising strength line (brand/icon-rounded.svg). */
export function BrandIcon({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" aria-hidden="true" className={className}>
      <rect width="1024" height="1024" rx="230" fill="#304c5a" />
      <g transform="translate(512 512) scale(1.1) translate(-512 -510)">
        <path d="M292 300 V720 A220 80 0 0 0 732 720 V300 Z" fill="#048280" />
        <ellipse cx="512" cy="300" rx="220" ry="80" fill="#06bcb3" />
        <path d="M375 628 L471 523 L553 589 L663 444" fill="none" stroke="#e6d787" strokeWidth="52" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export function BrandMark({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <BrandCube size={44} />
      <span className={cx('font-display text-xl font-bold tracking-tight', inverted ? 'text-white' : 'text-ink')}>
        Beton<span className={inverted ? 'text-accent-500' : 'text-link'}>IQ</span>
      </span>
    </div>
  );
}

/** Initials avatar (Turkish-aware upper-casing). */
export function Avatar({ name, muted = false, size = 40 }: { name: string; muted?: boolean; size?: number }) {
  const initials =
    name
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toLocaleUpperCase('tr-TR'))
      .join('') || '?';
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={cx(
        'font-display inline-flex shrink-0 items-center justify-center rounded-full text-sm font-bold',
        muted ? 'bg-surface-alt text-ink-muted' : 'bg-graphite-900 text-accent-400',
      )}
    >
      {initials}
    </span>
  );
}

/**
 * The strength curve (dayanım eğrisi): concrete strength gain from day 0 to day 28,
 * drawn once along the bottom of a page band. Points mark 7 and 28 days.
 */
export function StrengthCurve() {
  return (
    <div className="strength-curve pointer-events-none absolute inset-x-0 bottom-0 h-12" aria-hidden="true">
      <svg viewBox="0 0 1000 48" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="strength-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ecd09c" stopOpacity="0.22" />
            <stop offset="1" stopColor="#ecd09c" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 46 C70 44 130 24 250 16.6 S560 7 1000 4.5 V48 H0 Z" fill="url(#strength-fill)" />
        <path
          className="curve"
          pathLength={1}
          d="M0 46 C70 44 130 24 250 16.6 S560 7 1000 4.5"
          fill="none"
          stroke="#e6d787"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
      <span className="point point-7 absolute h-2 w-2 rounded-full bg-lime-400 ring-4 ring-lime-400/20" style={{ left: 'calc(25% - 4px)', top: 'calc(16.6px - 4px)' }} />
      <span className="point point-28 absolute h-2 w-2 rounded-full bg-lime-400 ring-4 ring-lime-400/20" style={{ left: 'calc(98.5% - 4px)', top: '0.5px' }} />
    </div>
  );
}

/**
 * Shown the instant a page is navigated to, before its data arrives. Same shape and colour as
 * PageBand, so the real page fills in place instead of a grey block being swapped for a dark one.
 */
export function PageSkeleton() {
  return (
    <div aria-busy="true">
      <section className="relative mb-8 overflow-hidden rounded-2xl bg-graphite-950">
        <div className="flex min-h-72 flex-col justify-end gap-6 px-6 pt-10 pb-16 sm:min-h-80 sm:px-8 lg:min-h-96 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl flex-1">
            <div className="h-9 w-56 animate-pulse rounded-md bg-white/10" />
            <div className="mt-3 h-4 w-full max-w-md animate-pulse rounded bg-white/5" />
            <div className="mt-5 flex gap-3">
              <div className="h-9 w-28 animate-pulse rounded-lg bg-white/10" />
              <div className="h-9 w-28 animate-pulse rounded-lg bg-white/5" />
            </div>
          </div>
        </div>
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-48 animate-pulse rounded-2xl bg-surface-hover/70" />
        <div className="h-48 animate-pulse rounded-2xl bg-surface-hover/70" />
      </div>
    </div>
  );
}

export type BandStat = { label: string; value: ReactNode; suffix?: string };

/** Page opening: subject photograph, title, real figures, and the strength curve. */
export function PageBand({
  image,
  imagePosition = 'object-center',
  title,
  description,
  stats,
  actions,
}: {
  image: string;
  imagePosition?: string;
  title: string;
  description?: string;
  stats?: BandStat[];
  actions?: ReactNode;
}) {
  return (
    <section className="relative mb-8 overflow-hidden rounded-2xl bg-graphite-950 text-white">
      <Image src={image} alt="" fill loading="eager" sizes="(min-width: 1280px) 1200px, 100vw" className={cx('object-cover', imagePosition)} />
      {/* Photo stays vivid; darkening only where text sits (left, bottom). */}
      <div className="absolute inset-0 bg-linear-to-r from-graphite-950/90 via-graphite-950/50 to-transparent to-80%" />
      <div className="absolute inset-0 bg-linear-to-t from-graphite-950/70 via-transparent to-graphite-950/25" />
      <div className="relative flex min-h-72 flex-col justify-end gap-6 px-6 pt-10 pb-16 sm:min-h-80 sm:px-8 lg:min-h-96 lg:flex-row lg:items-end lg:justify-between [text-shadow:0_1px_10px_rgb(0_0_0/0.55)]">
        <div className="max-w-xl">
          <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
          {description ? <p className="mt-2 text-sm leading-6 text-concrete-100">{description}</p> : null}
          {actions ? <div className="mt-5 flex flex-wrap gap-3">{actions}</div> : null}
        </div>
        {stats && stats.length > 0 ? (
          <dl className="flex flex-wrap gap-x-10 gap-y-4 rounded-xl bg-graphite-950/60 px-5 py-3 backdrop-blur-sm">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="text-xs text-concrete-300">{s.label}</dt>
                <dd className="font-display tabular mt-1 text-3xl font-bold">
                  {s.value}
                  {s.suffix ? <span className="ml-1 text-base font-medium text-concrete-300">{s.suffix}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      <StrengthCurve />
    </section>
  );
}
