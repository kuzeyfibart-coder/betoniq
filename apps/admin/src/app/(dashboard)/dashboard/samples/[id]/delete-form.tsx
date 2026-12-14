'use client';

import { useActionState } from 'react';

import { deleteSampleAction } from '@/app/actions/samples';
import { useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { initialFormState } from '@/lib/form-state';

/** Remove a sample saved by mistake; asks first, and the server refuses once results exist. */
export function DeleteSampleForm({ id, no }: { id: string; no: string }) {
  const [state, action] = useActionState(deleteSampleAction, initialFormState);
  const t = useT();
  return (
    <form
      action={action}
      className="space-y-2"
      onSubmit={(e) => {
        if (!window.confirm(`${t('samples.delete.confirmTitle')}\n\n${t('samples.delete.confirmBody', { no })}`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="ghost" pendingLabel="…" className="h-9 px-3 text-sm text-danger">
        {t('samples.delete.button')}
      </SubmitButton>
      {state.status === 'error' ? <p className="text-xs text-danger">{state.message}</p> : null}
    </form>
  );
}
