'use client';

import { useFormStatus } from 'react-dom';

import { useT } from './i18n-provider';
import { Avatar } from './ui';

/**
 * One company on the selection page. While the choice is being processed the card shows a spinner and
 * "Opening…" and cannot be pressed again, so the short wait never looks like a frozen page.
 */
export function CompanyCardButton({
  name,
  roleLabel,
  typeLabel,
}: {
  name: string;
  roleLabel: string;
  typeLabel: string;
}) {
  const { pending } = useFormStatus();
  const t = useT();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="lift group flex w-full items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-left hover:border-accent-500 disabled:cursor-wait disabled:opacity-80"
    >
      <Avatar name={name} size={48} />
      <span className="flex-1">
        <span className="block font-semibold text-ink">{name}</span>
        <span className="block text-sm text-ink-soft">{pending ? t('selectCompany.opening') : roleLabel}</span>
        <span className="block text-xs text-ink-muted">{typeLabel}</span>
      </span>
      {pending ? (
        <span
          className="mx-2 h-5 w-5 animate-spin rounded-full border-2 border-ink-muted border-t-accent-400"
          aria-hidden="true"
        />
      ) : (
        <span className="px-2 text-2xl text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-400" aria-hidden="true">
          ›
        </span>
      )}
    </button>
  );
}
