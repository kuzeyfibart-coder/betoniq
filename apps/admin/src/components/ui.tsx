import type { ComponentProps, ReactNode } from 'react';

export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('rounded-lg border border-concrete-200 bg-white p-6 shadow-sm', className)}>{children}</section>;
}

export function CardHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div>
        <h2 className="text-base font-semibold text-graphite-900">{title}</h2>
        {description ? <p className="mt-1 text-sm text-concrete-500">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-graphite-900">{title}</h1>
        {description ? <p className="mt-1 text-sm text-concrete-500">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}

const buttonVariants = {
  primary: 'bg-accent-500 text-graphite-950 hover:bg-accent-400 disabled:bg-accent-400',
  secondary: 'border border-concrete-300 bg-white text-graphite-900 hover:bg-concrete-100',
  dark: 'bg-graphite-900 text-white hover:bg-graphite-800',
  ghost: 'text-graphite-700 hover:bg-concrete-100',
} as const;

export function Button({
  variant = 'primary',
  className,
  ...props
}: ComponentProps<'button'> & { variant?: keyof typeof buttonVariants }) {
  return (
    <button
      className={cx(
        'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-70',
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
      <label htmlFor={name} className="block text-sm font-medium text-graphite-800">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="text-xs font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-concrete-500">{hint}</p>
      ) : null}
    </div>
  );
}

const inputBase =
  'block w-full rounded-md border bg-white px-3 text-sm text-graphite-900 placeholder:text-concrete-400 shadow-sm transition-colors focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/30 disabled:bg-concrete-50 disabled:text-concrete-500';

export function Input({ invalid, className, ...props }: ComponentProps<'input'> & { invalid?: boolean }) {
  return (
    <input
      id={props.name}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? `${props.name}-error` : undefined}
      className={cx(inputBase, 'h-10', invalid ? 'border-red-500' : 'border-concrete-300', className)}
      {...props}
    />
  );
}

export function Textarea({ invalid, className, ...props }: ComponentProps<'textarea'> & { invalid?: boolean }) {
  return (
    <textarea
      id={props.name}
      aria-invalid={invalid || undefined}
      className={cx(inputBase, 'py-2', invalid ? 'border-red-500' : 'border-concrete-300', className)}
      {...props}
    />
  );
}

export function Alert({ tone, children }: { tone: 'error' | 'success' | 'info' | 'warning'; children: ReactNode }) {
  const tones = {
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    info: 'border-blue-200 bg-blue-50 text-blue-800',
    warning: 'border-accent-400/50 bg-accent-100 text-graphite-800',
  } as const;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cx('rounded-md border px-4 py-3 text-sm', tones[tone])}>
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'accent' }: { children: ReactNode; tone?: 'accent' | 'neutral' }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
        tone === 'accent' ? 'bg-accent-100 text-accent-600' : 'bg-concrete-100 text-concrete-500',
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-md bg-concrete-200', className)} />;
}

/** BetonIQ app icon: cylinder specimen + rising strength line (brand/icon-rounded.svg). */
export function BrandIcon({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" aria-hidden="true" className={className}>
      <rect width="1024" height="1024" rx="230" fill="#0d1b2a" />
      <g transform="translate(512 512) scale(1.1) translate(-512 -510)">
        <path d="M292 300 V720 A220 80 0 0 0 732 720 V300 Z" fill="#1b3a5c" />
        <ellipse cx="512" cy="300" rx="220" ry="80" fill="#21c4c4" />
        <path d="M375 628 L471 523 L553 589 L663 444" fill="none" stroke="#c8f04a" strokeWidth="52" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export function BrandMark({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <BrandIcon size={36} className={inverted ? 'ring-1 ring-white/10 rounded-[8px]' : undefined} />
      <span className={cx('font-display text-xl font-bold tracking-tight', inverted ? 'text-white' : 'text-graphite-900')}>
        Beton<span className={inverted ? 'text-accent-500' : 'text-accent-600'}>IQ</span>
      </span>
    </div>
  );
}
