'use client';

import { useActionState } from 'react';

import { setDemouldedAction } from '@/app/actions/samples';
import { useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

/** Enter the time the specimens left their moulds; `value` is a Turkish wall-clock "YYYY-MM-DDTHH:mm" or "". */
export function MouldForm({ id, value }: { id: string; value: string }) {
  const [state, action] = useActionState(setDemouldedAction, initialFormState);
  const t = useT();
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <label className="block text-xs text-ink-soft" htmlFor="demoulded_at">
        {t('samples.mould.at')}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Input id="demoulded_at" name="demoulded_at" type="datetime-local" defaultValue={value} required className="h-9 w-56" />
        <SubmitButton variant="secondary" pendingLabel="…" className="h-9 px-3 text-sm">
          {t('samples.mould.save')}
        </SubmitButton>
      </div>
      {state.status === 'error' ? <p className="text-xs text-danger">{state.message}</p> : null}
      {state.status === 'success' ? <p className="text-xs text-success">{state.message}</p> : null}
    </form>
  );
}
