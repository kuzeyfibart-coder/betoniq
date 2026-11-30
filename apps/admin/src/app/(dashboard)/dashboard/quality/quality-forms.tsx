'use client';

import type { MessageKey } from '@betoniq/shared';
import { useActionState, useRef } from 'react';

import {
  addCorrectiveActionAction,
  createNonconformityAction,
  setActionStatusAction,
  updateNonconformityAction,
} from '@/app/actions/quality';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../aggregate/aggregate-forms';

const SOURCES = ['test_result', 'field_inspection', 'aggregate_test', 'customer_complaint', 'internal_audit', 'supplier', 'other'] as const;
const SEVERITIES = ['minor', 'major', 'critical'] as const;
const STATUSES = ['open', 'investigating', 'action_required', 'closed', 'cancelled'] as const;
const ACTION_TYPES = ['containment', 'corrective', 'preventive'] as const;

export function NewNcForm({
  plants,
  samples,
  defaults,
}: {
  plants: { id: string; name: string }[];
  samples: { id: string; label: string }[];
  defaults: { sampleId: string; title: string; source: string };
}) {
  const [state, action, pending] = useActionState(createNonconformityAction, initialFormState);
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="space-y-4" noValidate autoComplete="off">
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      <Field label={t('quality.f.title')} name="title" error={m(e.title)}>
        <Input autoComplete="off" name="title" defaultValue={defaults.title} invalid={Boolean(e.title)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('quality.f.source')} name="source_type" error={m(e.source_type)}>
          <select id="source_type" name="source_type" defaultValue={defaults.source} className={selectClass}>
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {t(`quality.source.${s}` as MessageKey)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('quality.f.severity')} name="severity">
          <select id="severity" name="severity" defaultValue="major" className={selectClass}>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {t(`quality.severity.${s}` as MessageKey)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('quality.f.sample')} name="sample_id">
          <select id="sample_id" name="sample_id" defaultValue={defaults.sampleId} className={selectClass}>
            <option value="">—</option>
            {samples.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('aggregate.f.plant')} name="plant_id">
          <select id="plant_id" name="plant_id" defaultValue="" className={selectClass}>
            <option value="">{t('aggregate.allPlants')}</option>
            {plants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label={t('quality.f.description')} name="description" error={m(e.description)}>
        <Textarea name="description" rows={3} invalid={Boolean(e.description)} />
      </Field>
      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {t('quality.open')}
      </SubmitButton>
    </form>
  );
}

export function NcStatusForm({ id, status, rootCause }: { id: string; status: string; rootCause: string | null }) {
  const [state, action, pending] = useActionState(updateNonconformityAction, initialFormState);
  const t = useT();
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="space-y-4" noValidate>
      {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}
      <input type="hidden" name="id" value={id} />
      <Field label={t('quality.f.status')} name="status">
        <select id="status" name="status" defaultValue={status} className={selectClass}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`quality.status.${s}` as MessageKey)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('quality.f.rootCause')} name="root_cause" hint={t('quality.rootCauseHint')}>
        <Textarea name="root_cause" rows={4} defaultValue={rootCause ?? ''} />
      </Field>
      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {t('common.save')}
      </SubmitButton>
    </form>
  );
}

export function AddActionForm({ ncId, members }: { ncId: string; members: { id: string; name: string }[] }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: Parameters<typeof addCorrectiveActionAction>[0], fd: FormData) => {
    const r = await addCorrectiveActionAction(prev, fd);
    if (r.status === 'success') ref.current?.reset();
    return r;
  }, initialFormState);
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} onSubmit={keepValuesOnSubmit(action)} className="space-y-3" noValidate autoComplete="off">
      {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}
      <input type="hidden" name="nonconformity_id" value={ncId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('quality.f.actionType')} name="action_type">
          <select id="action_type" name="action_type" defaultValue="corrective" className={selectClass}>
            {ACTION_TYPES.map((s) => (
              <option key={s} value={s}>
                {t(`quality.actionType.${s}` as MessageKey)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('quality.f.responsible')} name="responsible_user_id">
          <select id="responsible_user_id" name="responsible_user_id" defaultValue="" className={selectClass}>
            <option value="">—</option>
            {members.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('quality.f.dueOn')} name="due_on" error={m(e.due_on)}>
          <Input name="due_on" type="date" invalid={Boolean(e.due_on)} />
        </Field>
      </div>
      <Field label={t('quality.f.actionDescription')} name="description" error={m(e.description)}>
        <Textarea name="description" rows={2} invalid={Boolean(e.description)} />
      </Field>
      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {t('quality.addAction')}
      </SubmitButton>
    </form>
  );
}

export function ActionStatusButtons({ id, status }: { id: string; status: string }) {
  const [state, action] = useActionState(setActionStatusAction, initialFormState);
  const t = useT();
  const next: Record<string, string[]> = {
    planned: ['in_progress', 'completed', 'cancelled'],
    in_progress: ['completed', 'cancelled'],
    completed: ['verified'],
  };
  const options = next[status] ?? [];
  if (!options.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {options.map((s) => (
        <form key={s} action={action}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={s} />
          <SubmitButton variant={s === 'cancelled' ? 'ghost' : 'secondary'} pendingLabel="…" className="h-8 px-3 text-xs">
            {t(`quality.toActionStatus.${s}` as MessageKey)}
          </SubmitButton>
        </form>
      ))}
      {state.status === 'error' ? <span className="text-xs text-red-600">{state.message}</span> : null}
    </div>
  );
}
