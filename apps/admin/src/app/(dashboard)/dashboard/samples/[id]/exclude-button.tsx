'use client';

import { useActionState, useState } from 'react';

import { excludeResultAction } from '@/app/actions/samples';
import { useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

/** Leave a specimen out of the set result with a written reason. */
export function ExcludeButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(excludeResultAction, initialFormState);
  const t = useT();
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-concrete-500 underline hover:text-graphite-900">
        {t('samples.exclude')}
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <Input name="reason" autoComplete="off" placeholder={t('samples.excludeReason')} className="h-8 w-48" aria-label={t('samples.excludeReason')} />
      <SubmitButton variant="secondary" pendingLabel="…" className="h-8 px-2 text-xs">
        {t('samples.exclude')}
      </SubmitButton>
      {state.status === 'error' ? <span className="w-full text-xs text-red-600">{state.message}</span> : null}
    </form>
  );
}
