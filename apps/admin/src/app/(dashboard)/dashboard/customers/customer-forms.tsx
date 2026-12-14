'use client';

import { useActionState, useRef } from 'react';

import { createCustomerAction, createProjectAction, setCustomerActiveAction } from '@/app/actions/production';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input } from '@/components/ui';
import { initialFormState, type FormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

function useResettingAction(fn: (prev: FormState, fd: FormData) => Promise<FormState>) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const r = await fn(prev, fd);
    if (r.status === 'success') ref.current?.reset();
    return r;
  }, initialFormState);
  return { ref, state, action, pending };
}

export function NewCustomerForm() {
  const { ref, state, action, pending } = useResettingAction(createCustomerAction);
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} onSubmit={keepValuesOnSubmit(action)} className="space-y-3" noValidate autoComplete="off">
      {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}
      <Field label={t('production.f.customerName')} name="name" error={m(e.name)}>
        <Input autoComplete="off" name="name" invalid={Boolean(e.name)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('production.f.contact')} name="contact_name">
          <Input autoComplete="off" name="contact_name" />
        </Field>
        <Field label={t('fields.phone')} name="phone">
          <Input autoComplete="off" name="phone" type="tel" />
        </Field>
      </div>
      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {t('production.addCustomer')}
      </SubmitButton>
    </form>
  );
}

export function CustomerActiveForm({ customerId, active }: { customerId: string; active: boolean }) {
  const [state, action] = useActionState(setCustomerActiveAction, initialFormState);
  const t = useT();
  return (
    <form action={action} className="mt-3 border-t border-line pt-3">
      {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}
      <input type="hidden" name="id" value={customerId} />
      <input type="hidden" name="active" value={active ? 'false' : 'true'} />
      <SubmitButton variant="secondary" pendingLabel="…" className="h-8 px-3 text-xs">
        {active ? t('production.finishWork') : t('production.reopenWork')}
      </SubmitButton>
    </form>
  );
}

export function NewSiteForm({ customerId }: { customerId: string }) {
  const { ref, state, action, pending } = useResettingAction(createProjectAction);
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} onSubmit={keepValuesOnSubmit(action)} className="mt-3 space-y-2 rounded-xl border border-dashed border-line p-3" noValidate autoComplete="off">
      {state.message ? <Alert tone={state.status === 'success' ? 'success' : 'error'}>{state.message}</Alert> : null}
      <input type="hidden" name="customer_id" value={customerId} />
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label={t('production.f.siteName')} name={`name-${customerId}`} error={m(e.name)}>
          <Input autoComplete="off" id={`name-${customerId}`} name="name" invalid={Boolean(e.name)} />
        </Field>
        <Field label={t('fields.address')} name={`address-${customerId}`}>
          <Input autoComplete="off" id={`address-${customerId}`} name="address" />
        </Field>
        <Field label={t('production.f.inspection')} name={`insp-${customerId}`}>
          <Input autoComplete="off" id={`insp-${customerId}`} name="building_inspection_firm" />
        </Field>
      </div>
      <SubmitButton variant="secondary" pending={pending} pendingLabel={t('common.saving')} className="h-8 px-3 text-xs">
        {t('production.addSite')}
      </SubmitButton>
    </form>
  );
}
