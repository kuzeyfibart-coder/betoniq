'use client';

import {
  FINES_CATEGORIES,
  defaultSieveSet,
  finesCategoriesFor,
  gradingCategoriesFor,
  gradingSource,
  standardEnvelope,
  type FinesCategory,
  type GradingCategory,
} from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';
import { useActionState, useState } from 'react';

import { saveLimitsAction } from '@/app/actions/aggregate';
import { formatNumber, formatSize } from '@/components/aggregate-charts';
import { useLocale, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Button, Field, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { keepValuesOnSubmit } from '@/lib/form-submit';

import { selectClass, type AggregateFormValue } from './aggregate-forms';

function fraction(value: string | null): { d: number; D: number } | null {
  const m = value ? /^([0-9.]+)-([0-9.]+)$/.exec(value) : null;
  return m ? { d: Number(m[1]), D: Number(m[2]) } : null;
}

type Pair = { min: string; max: string };

/**
 * Two curves per aggregate:
 *  1. the standard reference (category chosen here, values from the standards),
 *  2. the user's own limits (supplier declaration / own specification).
 */
export function LimitsForm({ value, readOnly }: { value: AggregateFormValue; readOnly: boolean }) {
  const [state, formAction, pending] = useActionState(saveLimitsAction, initialFormState);
  const t = useT();
  const locale = useLocale();
  const fr = fraction(value.size_fraction);
  const gradingOptions = fr ? gradingCategoriesFor(fr.d, fr.D) : [];
  const finesOptions = fr ? finesCategoriesFor(fr.d) : [];
  const num = (v: number | null | undefined) => (v === null || v === undefined ? '' : formatNumber(v, locale, 2));

  const [grading, setGrading] = useState<string>(value.limits.standardGrading ?? '');
  const [fines, setFines] = useState<string>(value.limits.standardFines ?? '');
  const [own, setOwn] = useState<Record<string, Pair>>(() =>
    Object.fromEntries((value.limits.sieve ?? []).map((l) => [String(l.sizeMm), { min: num(l.minPassingPct), max: num(l.maxPassingPct) }])),
  );
  const [maxFines, setMaxFines] = useState(num(value.limits.maxFinesPct));
  const [maxMb, setMaxMb] = useState(num(value.limits.maxMbValue));

  const reference = fr && grading ? standardEnvelope(grading as GradingCategory, fr.d, fr.D) : [];
  const sizes: number[] = [
    ...new Set([...defaultSieveSet(fr?.D ?? null), ...reference.map((r) => r.sizeMm), ...Object.keys(own).map(Number)]),
  ].sort((a, b) => b - a);

  function copyStandard() {
    setOwn((prev) => {
      const next = { ...prev };
      for (const r of reference) next[String(r.sizeMm)] = { min: num(r.min), max: num(r.max) };
      return next;
    });
    if (fines) setMaxFines(num(FINES_CATEGORIES[fines as FinesCategory]));
  }

  const setPair = (size: number, key: keyof Pair, v: string) =>
    setOwn((prev) => ({ ...prev, [String(size)]: { ...(prev[String(size)] ?? { min: '', max: '' }), [key]: v } }));

  const gradingLabel = (c: GradingCategory) => {
    const src = gradingSource(c);
    return `${t(`aggregate.std.${c.replace('/', '_')}` as MessageKey)} · ${src.standard} ${src.table}`;
  };

  return (
    <form onSubmit={keepValuesOnSubmit(formAction)} className="space-y-6" noValidate>
      {state.status === 'error' && state.message ? <Alert tone="error">{state.message}</Alert> : null}
      {state.status === 'success' ? <Alert tone="success">{state.message}</Alert> : null}
      <input type="hidden" name="id" value={value.id} />

      {/* 1. Standard reference */}
      <section className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/60 p-4">
        <div className="flex items-center gap-2">
          <span className="h-0.5 w-6 border-t-2 border-dashed border-sky-600" aria-hidden="true" />
          <h3 className="text-sm font-bold text-graphite-900">{t('aggregate.stdTitle')}</h3>
        </div>
        <p className="text-xs text-concrete-600">{t('aggregate.stdIntro')}</p>
        {!fr ? (
          <Alert tone="info">{t('aggregate.stdNeedsFraction')}</Alert>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('aggregate.stdGrading')} name="standard_grading">
                <select
                  id="standard_grading"
                  name="standard_grading"
                  value={grading}
                  onChange={(e) => setGrading(e.target.value)}
                  disabled={readOnly}
                  className={selectClass}
                >
                  <option value="">{t('aggregate.stdNone')}</option>
                  {gradingOptions.map((c) => (
                    <option key={c} value={c}>
                      {gradingLabel(c)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('aggregate.stdFines')} name="standard_fines">
                <select id="standard_fines" name="standard_fines" value={fines} onChange={(e) => setFines(e.target.value)} disabled={readOnly} className={selectClass}>
                  <option value="">{t('aggregate.stdNone')}</option>
                  {finesOptions.map((c) => (
                    <option key={c} value={c}>
                      {t('aggregate.stdFinesOption', { code: c, max: formatNumber(FINES_CATEGORIES[c], locale, 1) })}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {reference.length > 0 ? (
              <div className="overflow-hidden rounded-lg border border-sky-200 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-sky-50 text-left text-xs text-concrete-500">
                    <tr>
                      <th className="px-3 py-1.5 font-medium">{t('aggregate.sieveMm')}</th>
                      <th className="px-3 py-1.5 font-medium">{t('aggregate.passingRange')}</th>
                    </tr>
                  </thead>
                  <tbody className="tabular divide-y divide-sky-100">
                    {reference.map((r) => (
                      <tr key={r.sizeMm}>
                        <td className="px-3 py-1 font-semibold text-graphite-800">{formatSize(r.sizeMm, locale)}</td>
                        <td className="px-3 py-1 text-graphite-700">
                          %{num(r.min)} – %{num(r.max)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            <p className="text-xs text-concrete-500">{t('aggregate.stdVerify')}</p>
          </>
        )}
      </section>

      {/* 2. Own limits */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-0.5 w-6 border-t-2 border-dashed border-lime-600" aria-hidden="true" />
            <h3 className="text-sm font-bold text-graphite-900">{t('aggregate.ownTitle')}</h3>
          </div>
          {!readOnly && reference.length > 0 ? (
            <Button type="button" variant="secondary" className="h-8 px-3 text-xs" onClick={copyStandard}>
              <Icons.arrowRight width={14} height={14} className="rotate-90" />
              {t('aggregate.copyStandard')}
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-concrete-600">{t('aggregate.limitsIntro')}</p>
        <div className="overflow-hidden rounded-xl border border-concrete-200">
          <table className="w-full text-sm">
            <thead className="bg-concrete-50 text-left text-xs text-concrete-500">
              <tr>
                <th className="px-3 py-2 font-medium">{t('aggregate.sieveMm')}</th>
                <th className="px-3 py-2 font-medium">{t('aggregate.minPassing')}</th>
                <th className="px-3 py-2 font-medium">{t('aggregate.maxPassing')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-concrete-200">
              {sizes.map((size) => {
                const p = own[String(size)] ?? { min: '', max: '' };
                return (
                  <tr key={size}>
                    <td className="font-display tabular px-3 py-1.5 font-semibold text-graphite-800">
                      {formatSize(size, locale)}
                      <input type="hidden" name="limit_size" value={size} />
                    </td>
                    <td className="px-3 py-1.5">
                      <Input
                        name="limit_min"
                        id={`limit_min_${size}`}
                        aria-label={`${formatSize(size, locale)} mm ${t('aggregate.minPassing')}`}
                        inputMode="decimal"
                        value={p.min}
                        onChange={(e) => setPair(size, 'min', e.target.value)}
                        disabled={readOnly}
                        className="h-8"
                      />
                    </td>
                    <td className="px-3 py-1.5">
                      <Input
                        name="limit_max"
                        id={`limit_max_${size}`}
                        aria-label={`${formatSize(size, locale)} mm ${t('aggregate.maxPassing')}`}
                        inputMode="decimal"
                        value={p.max}
                        onChange={(e) => setPair(size, 'max', e.target.value)}
                        disabled={readOnly}
                        className="h-8"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('aggregate.f.maxFines')} name="max_fines">
            <Input name="max_fines" inputMode="decimal" value={maxFines} onChange={(e) => setMaxFines(e.target.value)} disabled={readOnly} />
          </Field>
          <Field label={t('aggregate.f.maxMb')} name="max_mb" hint={t('aggregate.mbNoStandard')}>
            <Input name="max_mb" inputMode="decimal" value={maxMb} onChange={(e) => setMaxMb(e.target.value)} disabled={readOnly} />
          </Field>
        </div>
      </section>

      {readOnly ? null : (
        <SubmitButton pending={pending} pendingLabel={t('common.saving')}>
          {t('aggregate.saveLimits')}
        </SubmitButton>
      )}
    </form>
  );
}
