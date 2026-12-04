'use client';

import type { MessageKey } from '@betoniq/shared';
import { useActionState } from 'react';

import { addCalibrationAction, createDeviceAction } from '@/app/actions/equipment';
import { useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass } from '../../aggregate/aggregate-forms';

const TYPES = ['compression_machine', 'scale', 'thermometer', 'slump_cone', 'air_meter', 'sieve_set', 'oven', 'curing_tank', 'caliper', 'other'] as const;

export function NewDeviceForm() {
  const [state, formAction, pending] = useActionState(createDeviceAction, initialFormState);
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4" noValidate autoComplete="off">
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {state.status === 'success' && state.message ? <Alert tone="success">{state.message}</Alert> : null}
      <Field label={t('equipment.f.name')} name="name" error={m(e.name)}>
        <Input name="name" required invalid={Boolean(e.name)} />
      </Field>
      <Field label={t('equipment.f.type')} name="device_type" error={m(e.device_type)}>
        <select id="device_type" name="device_type" defaultValue="compression_machine" className={selectClass}>
          {TYPES.map((k) => (
            <option key={k} value={k}>
              {t(`equipment.type.${k}` as MessageKey)}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('equipment.f.manufacturer')} name="manufacturer" error={m(e.manufacturer)}>
          <Input name="manufacturer" invalid={Boolean(e.manufacturer)} />
        </Field>
        <Field label={t('equipment.f.model')} name="model" error={m(e.model)}>
          <Input name="model" invalid={Boolean(e.model)} />
        </Field>
        <Field label={t('equipment.f.serial')} name="serial_no" error={m(e.serial_no)}>
          <Input name="serial_no" invalid={Boolean(e.serial_no)} />
        </Field>
        <Field label={t('equipment.f.asset')} name="asset_tag" error={m(e.asset_tag)}>
          <Input name="asset_tag" invalid={Boolean(e.asset_tag)} />
        </Field>
      </div>
      <Field label={t('equipment.f.interval')} name="calibration_interval_months" error={m(e.calibration_interval_months)}>
        <Input name="calibration_interval_months" inputMode="numeric" placeholder="12" invalid={Boolean(e.calibration_interval_months)} />
      </Field>
      <Field label={t('equipment.f.notes')} name="notes" error={m(e.notes)}>
        <Textarea name="notes" rows={2} invalid={Boolean(e.notes)} />
      </Field>
      <SubmitButton pending={pending} pendingLabel="…">
        {t('equipment.add')}
      </SubmitButton>
    </form>
  );
}

export function CalibrationForm({ deviceId, intervalMonths, today }: { deviceId: string; intervalMonths: number | null; today: string }) {
  const [state, formAction, pending] = useActionState(addCalibrationAction, initialFormState);
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  // Default end date = calibration date + the device's interval (user can change it).
  const due = new Date(Date.parse(`${today}T12:00:00Z`));
  due.setUTCMonth(due.getUTCMonth() + (intervalMonths ?? 12));
  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-4" noValidate autoComplete="off">
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {state.status === 'success' && state.message ? <Alert tone="success">{state.message}</Alert> : null}
      <input type="hidden" name="device_id" value={deviceId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('equipment.calibratedOn')} name="calibrated_on" error={m(e.calibrated_on)}>
          <Input name="calibrated_on" type="date" defaultValue={today} max={today} invalid={Boolean(e.calibrated_on)} />
        </Field>
        <Field label={t('equipment.dueOn')} name="due_on" error={m(e.due_on)}>
          <Input name="due_on" type="date" defaultValue={due.toISOString().slice(0, 10)} invalid={Boolean(e.due_on)} />
        </Field>
        <Field label={t('equipment.certificate')} name="certificate_no" error={m(e.certificate_no)}>
          <Input name="certificate_no" invalid={Boolean(e.certificate_no)} />
        </Field>
        <Field label={t('equipment.provider')} name="provider" error={m(e.provider)}>
          <Input name="provider" invalid={Boolean(e.provider)} />
        </Field>
      </div>
      <Field label={t('equipment.result')} name="result" error={m(e.result)} hint={t('equipment.failWarn')}>
        <select id="result" name="result" defaultValue="pass" className={selectClass}>
          {(['pass', 'adjusted', 'fail'] as const).map((k) => (
            <option key={k} value={k}>
              {t(`equipment.resultName.${k}` as MessageKey)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('equipment.f.notes')} name="notes" error={m(e.notes)}>
        <Textarea name="notes" rows={2} invalid={Boolean(e.notes)} />
      </Field>
      <SubmitButton pending={pending} pendingLabel="…">
        {t('equipment.addCal')}
      </SubmitButton>
      <p className="text-xs text-concrete-500">{t('equipment.appendOnly')}</p>
    </form>
  );
}
