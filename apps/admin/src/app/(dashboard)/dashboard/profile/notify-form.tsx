'use client';

import { useActionState } from 'react';

import { setNotifyEmailAction } from '@/app/actions/company';
import { useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

/** Daily digest on/off. */
export function NotifyForm({ enabled }: { enabled: boolean }) {
  const [state, action] = useActionState(setNotifyEmailAction, initialFormState);
  const t = useT();
  return (
    <form action={action} className="space-y-3">
      {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}
      <p className="text-sm text-graphite-700">{enabled ? t('profile.notifyOn') : t('profile.notifyOff')}</p>
      <input type="hidden" name="enabled" value={enabled ? 'false' : 'true'} />
      <SubmitButton variant="secondary" pendingLabel="…">
        {enabled ? t('profile.notifyTurnOff') : t('profile.notifyTurnOn')}
      </SubmitButton>
    </form>
  );
}
