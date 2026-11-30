'use client';

import { useActionState } from 'react';

import { approveSessionAction } from '@/app/actions/samples';
import { useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { initialFormState } from '@/lib/form-state';

export function ApproveButton({ id }: { id: string }) {
  const [state, action] = useActionState(approveSessionAction, initialFormState);
  const t = useT();
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="dark" pendingLabel="…">
        {t('samples.approve')}
      </SubmitButton>
      {state.status === 'error' ? <span className="text-xs text-red-600">{state.message}</span> : null}
    </form>
  );
}
