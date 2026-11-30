'use client';

import type { MessageKey } from '@betoniq/shared';
import { useActionState, useRef } from 'react';

import { createEbisRecordAction } from '@/app/actions/quality';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../aggregate/aggregate-forms';

const TYPES = ['sample_registration', 'test_result_entry', 'result_correction', 'cancellation', 'other'] as const;
const STATUSES = ['recorded', 'pending', 'rejected', 'cancelled'] as const;

export function EbisForm({ samples, today, defaultSample }: { samples: { id: string; label: string }[]; today: string; defaultSample: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: Parameters<typeof createEbisRecordAction>[0], fd: FormData) => {
    const r = await createEbisRecordAction(prev, fd);
    if (r.status === 'success') ref.current?.reset();
    return r;
  }, initialFormState);
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} onSubmit={keepValuesOnSubmit(action)} className="space-y-4" noValidate autoComplete="off">
      {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}
      <Field label={t('quality.f.sample')} name="sample_id" error={m(e.sample_id)}>
        <select id="sample_id" name="sample_id" defaultValue={defaultSample} className={selectClass}>
          <option value="">—</option>
          {samples.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('ebis.f.reference')} name="ebis_reference" error={m(e.ebis_reference)}>
          <Input autoComplete="off" name="ebis_reference" invalid={Boolean(e.ebis_reference)} />
        </Field>
        <Field label={t('ebis.f.date')} name="transaction_date" error={m(e.transaction_date)}>
          <Input name="transaction_date" type="date" defaultValue={today} invalid={Boolean(e.transaction_date)} />
        </Field>
        <Field label={t('ebis.f.type')} name="transaction_type">
          <select id="transaction_type" name="transaction_type" defaultValue="sample_registration" className={selectClass}>
            {TYPES.map((s) => (
              <option key={s} value={s}>
                {t(`ebis.type.${s}` as MessageKey)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('quality.f.status')} name="status">
          <select id="status" name="status" defaultValue="recorded" className={selectClass}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`ebis.status.${s}` as MessageKey)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label={t('aggregate.f.notes')} name="notes">
        <Textarea name="notes" rows={2} />
      </Field>
      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {t('ebis.save')}
      </SubmitButton>
    </form>
  );
}
