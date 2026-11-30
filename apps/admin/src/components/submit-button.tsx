'use client';

import { useFormStatus } from 'react-dom';

import { useT } from './i18n-provider';
import { Button } from './ui';

export function SubmitButton({
  children,
  pendingLabel,
  variant = 'primary',
  className,
  pending: pendingOverride,
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  variant?: 'primary' | 'secondary' | 'dark' | 'ghost';
  className?: string;
  /** For forms submitted with keepValuesOnSubmit (useFormStatus does not see those). */
  pending?: boolean;
}) {
  const status = useFormStatus();
  const pending = pendingOverride ?? status.pending;
  const t = useT();
  return (
    <Button type="submit" variant={variant} disabled={pending} aria-busy={pending} className={className}>
      {pending ? (pendingLabel ?? t('form.processing')) : children}
    </Button>
  );
}
