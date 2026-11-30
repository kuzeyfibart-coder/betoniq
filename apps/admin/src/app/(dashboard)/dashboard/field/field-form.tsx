'use client';

import { useActionState, useRef } from 'react';

import { createFieldInspectionAction } from '@/app/actions/samples';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../aggregate/aggregate-forms';
import { CONCRETE_CLASS_OPTIONS, CONSISTENCY_OPTIONS, FreshFields } from '../samples/new/sample-form';

export function FieldForm({ plants, now }: { plants: { id: string; name: string }[]; now: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (prev: Parameters<typeof createFieldInspectionAction>[0], fd: FormData) => {
    const r = await createFieldInspectionAction(prev, fd);
    if (r.status === 'success') formRef.current?.reset();
    return r;
  }, initialFormState);
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  return (
    <form ref={formRef} onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4" noValidate autoComplete="off">
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t('samples.f.inspectedAt')} name="inspected_at" error={m(e.inspected_at)}>
          <Input autoComplete="off" name="inspected_at" type="datetime-local" defaultValue={now} invalid={Boolean(e.inspected_at)} />
        </Field>
        <Field label={t('aggregate.f.plant')} name="plant_id">
          <select id="plant_id" name="plant_id" defaultValue={plants[0]?.id ?? ''} className={selectClass}>
            {plants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('samples.f.site')} name="site_name" error={m(e.site_name)}>
          <Input autoComplete="off" name="site_name" invalid={Boolean(e.site_name)} />
        </Field>
        <Field label={t('samples.f.deliveryNote')} name="delivery_note_no" error={m(e.delivery_note_no)}>
          <Input autoComplete="off" name="delivery_note_no" invalid={Boolean(e.delivery_note_no)} />
        </Field>
        <Field label={t('samples.f.concreteClass')} name="concrete_class">
          <select id="concrete_class" name="concrete_class" defaultValue="" className={selectClass}>
            <option value="">—</option>
            {CONCRETE_CLASS_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('samples.f.consistency')} name="consistency_class" error={m(e.consistency_class)} hint={t('samples.consistencyHint')}>
          <select id="consistency_class" name="consistency_class" defaultValue="" className={selectClass}>
            <option value="">—</option>
            {CONSISTENCY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('samples.f.result')} name="result">
          <select id="result" name="result" defaultValue="observation" className={selectClass}>
            <option value="pass">{t('samples.result.pass')}</option>
            <option value="fail">{t('samples.result.fail')}</option>
            <option value="observation">{t('samples.result.observation')}</option>
          </select>
        </Field>
      </div>
      <FreshFields errors={e} />
      <Field label={t('aggregate.f.notes')} name="notes" error={m(e.notes)}>
        <Textarea name="notes" rows={2} invalid={Boolean(e.notes)} />
      </Field>
      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {t('samples.saveField')}
      </SubmitButton>
    </form>
  );
}
