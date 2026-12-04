'use client';

import { formatDate, type MessageKey } from '@betoniq/shared';
import { useActionState } from 'react';

import { approveConformityAction } from '@/app/actions/conformity';
import { useLocale, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Badge, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';

export type SavedView = { decision: 'conforming' | 'nonconforming'; evaluated_at: string; note: string | null; changed: boolean };

/** Recorded decision of one volume plus the (permission-gated) button to record it. */
export function DecisionCell({ groupKey, saved, canDecide, ready }: { groupKey: string; saved: SavedView | null; canDecide: boolean; ready: boolean }) {
  const [state, formAction] = useActionState(approveConformityAction, initialFormState);
  const t = useT();
  const locale = useLocale();
  return (
    <div className="space-y-2">
      {saved ? (
        <div className="space-y-1">
          <Badge tone={saved.decision === 'conforming' ? 'success' : 'danger'}>{t(`samples.conf.${saved.decision}` as MessageKey)}</Badge>
          <p className="text-[11px] text-concrete-500">{t('conformityRecord.savedOn', { date: formatDate(locale, saved.evaluated_at, 'short') })}</p>
          {saved.note ? <p className="text-[11px] text-concrete-600">{saved.note}</p> : null}
          {saved.changed ? <p className="text-[11px] font-medium text-amber-700">{t('conformityRecord.changed')}</p> : null}
        </div>
      ) : (
        <span className="text-xs text-concrete-400">{t('conformityRecord.none')}</span>
      )}
      {canDecide && ready && (!saved || saved.changed) ? (
        <form action={formAction} className="space-y-1.5">
          <input type="hidden" name="group_key" value={groupKey} />
          <Input name="note" placeholder={t('conformityRecord.note')} aria-label={t('conformityRecord.note')} autoComplete="off" />
          <SubmitButton variant="secondary" pendingLabel="…">
            {saved ? t('conformityRecord.saveAgain') : t('conformityRecord.save')}
          </SubmitButton>
        </form>
      ) : null}
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
    </div>
  );
}
