'use client';

import { calculateCompressiveStrength, meanStrength, type SpecimenType } from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import { useActionState, useState } from 'react';

import { recordCompressiveTestsAction } from '@/app/actions/samples';
import { formatNumber } from '@/components/aggregate-charts';
import { DeviceSelect, type DeviceOptionClient } from '@/components/device-select';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Card, Field, Input, Textarea } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

type Specimen = { id: string; specimen_no: number; specimen_type: string };
type Row = { load: string; a: string; b: string; h: string; m: string };

const num = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export function TestForm({
  sampleId,
  age,
  specimens,
  now,
  devices,
}: {
  sampleId: string;
  age: number;
  specimens: Specimen[];
  now: string;
  devices: DeviceOptionClient[];
}) {
  const [state, formAction, pending] = useActionState(recordCompressiveTestsAction, initialFormState);
  const t = useT();
  const m = useMessage();
  const locale = useLocale();
  const [rows, setRows] = useState<Record<string, Row>>({});
  const set = (id: string, key: keyof Row, v: string) =>
    setRows((p) => ({ ...p, [id]: { ...(p[id] ?? { load: '', a: '', b: '', h: '', m: '' }), [key]: v } }));

  const strengths = specimens.map((s) => {
    const r = rows[s.id];
    const load = r ? num(r.load) : null;
    if (!r || load === null || load <= 0) return null;
    try {
      return calculateCompressiveStrength({
        specimenType: s.specimen_type as SpecimenType,
        loadKn: load,
        sideAMm: num(r.a),
        sideBMm: num(r.b),
        heightMm: num(r.h),
        massG: num(r.m),
      });
    } catch {
      return null;
    }
  });
  const mean = meanStrength(strengths.filter((x) => x !== null).map((x) => x!.strengthMpa));

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-6" noValidate autoComplete="off">
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      <input type="hidden" name="sample_id" value={sampleId} />
      <input type="hidden" name="age_days" value={age} />

      <Card>
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <Field label={t('samples.f.testedAt')} name="tested_at" error={m(state.fieldErrors?.tested_at)}>
            <Input name="tested_at" type="datetime-local" defaultValue={now} />
          </Field>
          <DeviceSelect devices={devices} labelKey="labTests.f.equipment" />
          <div className="flex items-end justify-end">
            <div className="text-right">
              <p className="text-xs text-concrete-500">{t('samples.mean')}</p>
              <p className="font-display tabular text-4xl font-bold text-graphite-900">
                {mean !== null ? formatNumber(mean, locale, 1) : '—'} <span className="text-lg text-concrete-500">MPa</span>
              </p>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="text-left text-xs text-concrete-500">
              <tr className="border-b border-concrete-200">
                <th className="py-2 pr-2 font-medium">#</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.load')} (kN)</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.sideA')} (mm)</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.sideB')} (mm)</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.height')} (mm)</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.mass')} (g)</th>
                <th className="py-2 pr-2 font-medium">{t('samples.f.failure')}</th>
                <th className="py-2 pr-2 text-right font-medium">{t('samples.strength')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-concrete-100">
              {specimens.map((s, i) => {
                const r = rows[s.id] ?? { load: '', a: '', b: '', h: '', m: '' };
                const res = strengths[i];
                const cyl = s.specimen_type.startsWith('cylinder');
                const cell = (key: keyof Row, name: string, placeholder?: string, disabled?: boolean) => (
                  <td className="py-1.5 pr-2">
                    <Input
                      name={`${name}_${s.id}`}
                      aria-label={`${s.specimen_no} ${key}`}
                      inputMode="decimal"
                      value={r[key]}
                      placeholder={placeholder}
                      disabled={disabled}
                      onChange={(e) => set(s.id, key, e.target.value)}
                      className="h-9"
                    />
                  </td>
                );
                return (
                  <tr key={s.id}>
                    <td className="py-1.5 pr-2">
                      <input type="hidden" name="specimen_id" value={s.id} />
                      <span className="font-display font-bold text-graphite-900">{s.specimen_no}</span>
                      <span className="block text-[11px] text-concrete-400">{t(`samples.types.${s.specimen_type}` as MessageKey)}</span>
                    </td>
                    {cell('load', 'load')}
                    {cell('a', 'a', t('samples.nominal'))}
                    {cell('b', 'b', cyl ? '—' : t('samples.nominal'), cyl)}
                    {cell('h', 'h', t('samples.nominal'))}
                    {cell('m', 'm')}
                    <td className="py-1.5 pr-2">
                      <select name={`fail_${s.id}`} aria-label={t('samples.f.failure')} defaultValue="satisfactory" className="h-9 rounded-md border border-concrete-300 bg-white px-2 text-xs">
                        <option value="satisfactory">{t('samples.failureOk')}</option>
                        <option value="unsatisfactory">{t('samples.failureBad')}</option>
                      </select>
                    </td>
                    <td className="tabular py-1.5 pr-2 text-right">
                      <span className="font-display text-lg font-bold text-graphite-900">{res ? formatNumber(res.strengthMpa, locale, 1) : '—'}</span>
                      {res?.densityKgM3 ? <span className="block text-[11px] text-concrete-500">{res.densityKgM3} kg/m³</span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-concrete-500">{t('samples.testHint')}</p>
      </Card>

      <Card>
        <Field label={t('aggregate.f.notes')} name="notes">
          <Textarea name="notes" rows={2} />
        </Field>
      </Card>

      <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
        {t('samples.saveResults')}
      </SubmitButton>
    </form>
  );
}
