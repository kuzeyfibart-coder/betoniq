'use client';

import type { SieveResult } from '@betoniq/calculations';
import { formatDate, type MessageKey } from '@betoniq/shared';
import Link from 'next/link';
import { useActionState } from 'react';

import { finalizeTestAction, invalidateTestAction } from '@/app/actions/aggregate';
import { formatNumber, formatSize } from '@/components/aggregate-charts';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Badge, Input } from '@/components/ui';
import { initialFormState } from '@/lib/form-state';
import { physicalOutputs, physicalSpecByCode } from '@/lib/physical-tests';

import { CheckBadge } from './sieve/sieve-form';

type Check = { conformity: ClientTest['conformity']; failures: { kind: string; sizeMm?: number }[] };

function checks(test: ClientTest): { standard: Check; own: Check } | null {
  const c = test.calc as { standard?: Check; own?: Check } | null;
  return c?.standard && c?.own ? { standard: c.standard, own: c.own } : null;
}

function LimitsLink({ test }: { test: ClientTest }) {
  const t = useT();
  return (
    <Link href={`/dashboard/aggregate/${test.aggregate_source_id}#sinirlar`} className="font-semibold text-accent-700 hover:text-accent-600">
      {t('aggregate.enterLimits')}
    </Link>
  );
}

export type ClientTest = {
  id: string;
  code: 'AGG_SIEVE' | 'AGG_METHYLENE_BLUE' | 'AGG_WATER_ABSORPTION' | 'AGG_MOISTURE' | 'AGG_BULK_DENSITY';
  device_name: string | null;
  calibrated: boolean | null;
  aggregate_source_id: string;
  aggregate_name: string;
  fraction: string | null;
  tested_at: string | null;
  sample_ref: string | null;
  status: 'draft' | 'final' | 'invalidated';
  conformity: 'pending' | 'conforming' | 'nonconforming' | 'no_limits';
  invalidation_reason: string | null;
  notes: string | null;
  raw: Record<string, unknown>;
  calc: Record<string, unknown> | null;
};

export function ConformityBadge({ value }: { value: ClientTest['conformity'] }) {
  const t = useT();
  const tone = value === 'conforming' ? 'success' : value === 'nonconforming' ? 'danger' : 'neutral';
  return <Badge tone={tone}>{t(`aggregate.conformity.${value}` as MessageKey)}</Badge>;
}

export function StatusBadge({ value }: { value: ClientTest['status'] }) {
  const t = useT();
  return <Badge tone={value === 'final' ? 'accent' : 'neutral'}>{t(`aggregate.status.${value}` as MessageKey)}</Badge>;
}

function mainValue(test: ClientTest, locale: string, t: ReturnType<typeof useT>): string {
  if (!test.calc) return '—';
  if (test.code === 'AGG_METHYLENE_BLUE') return `MB ${formatNumber(test.calc.mbValue as number, locale, 2)} g/kg`;
  const physical = physicalSpecByCode(test.code);
  if (physical) {
    const main = physicalOutputs(physical, test.calc).find((o) => o.main);
    return main ? `${t(main.label)}: ${formatNumber(main.value, locale, main.decimals)} ${main.unit}` : '—';
  }
  return `${t('aggregate.fines')} %${formatNumber(test.calc.finesPct as number, locale)}`;
}

function PhysicalDetail({ test }: { test: ClientTest }) {
  const t = useT();
  const locale = useLocale();
  const spec = physicalSpecByCode(test.code);
  if (!spec) return null;
  const raw = test.raw as Record<string, number | null>;
  return (
    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
      {spec.fields
        .filter((f) => raw[f.key] != null)
        .map((f) => (
          <div key={f.key}>
            <dt className="text-xs text-concrete-500">{t(f.label)}</dt>
            <dd className="tabular font-semibold">
              {formatNumber(raw[f.key] as number, locale, 3)} {f.unit}
            </dd>
          </div>
        ))}
      {physicalOutputs(spec, test.calc).map((o) => (
        <div key={o.key}>
          <dt className="text-xs text-concrete-500">{t(o.label)}</dt>
          <dd className="tabular font-semibold text-accent-700">
            {formatNumber(o.value, locale, o.decimals)} {o.unit}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function TestActions({ test }: { test: ClientTest }) {
  const [finState, finAction] = useActionState(finalizeTestAction, initialFormState);
  const [invState, invAction] = useActionState(invalidateTestAction, initialFormState);
  const t = useT();
  const m = useMessage();
  if (test.status === 'invalidated') return null;
  return (
    <div className="mt-4 grid gap-4 border-t border-concrete-200 pt-4 sm:grid-cols-2">
      {test.status === 'draft' ? (
        <form action={finAction} className="space-y-2">
          {finState.status === 'error' ? <Alert tone="error">{finState.message}</Alert> : null}
          <p className="text-xs text-concrete-500">{t('aggregate.finalizeHint')}</p>
          <input type="hidden" name="id" value={test.id} />
          <SubmitButton variant="dark" pendingLabel="…">
            {t('aggregate.finalize')}
          </SubmitButton>
        </form>
      ) : (
        <div className="text-xs text-concrete-500">{t('aggregate.finalLockedHint')}</div>
      )}
      <form action={invAction} className="space-y-2">
        {invState.status === 'error' && invState.message ? <Alert tone="error">{invState.message}</Alert> : null}
        <label htmlFor={`reason-${test.id}`} className="block text-xs text-concrete-500">
          {t('aggregate.invalidateHint')}
        </label>
        <div className="flex gap-2">
          <Input id={`reason-${test.id}`} name="reason" placeholder={t('fields.reason')} invalid={Boolean(invState.fieldErrors?.reason)} />
          <input type="hidden" name="id" value={test.id} />
          <SubmitButton variant="secondary" pendingLabel="…">
            {t('aggregate.invalidate')}
          </SubmitButton>
        </div>
        {invState.fieldErrors?.reason ? <p className="text-xs font-medium text-red-600">{m(invState.fieldErrors.reason)}</p> : null}
      </form>
    </div>
  );
}

function SieveDetail({ test }: { test: ClientTest }) {
  const t = useT();
  const locale = useLocale();
  const calc = test.calc as (SieveResult & { failures?: { kind: string; sizeMm?: number }[] }) | null;
  if (!calc) return null;
  const both = checks(test);
  const failures = both ? [...both.standard.failures, ...both.own.failures] : (calc.failures ?? []);
  const bad = new Set(failures.filter((f) => f.kind === 'sieve').map((f) => f.sizeMm));
  const noLimits = both ? both.standard.conformity === 'no_limits' && both.own.conformity === 'no_limits' : test.conformity === 'no_limits';
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[420px] text-sm">
        <thead className="text-left text-xs text-concrete-500">
          <tr>
            <th className="py-1.5 pr-3 font-medium">{t('aggregate.sieveMm')}</th>
            <th className="py-1.5 pr-3 font-medium">{t('aggregate.retainedG')}</th>
            <th className="py-1.5 pr-3 font-medium">{t('aggregate.retainedPct')}</th>
            <th className="py-1.5 pr-3 font-medium">{t('aggregate.passingPct')}</th>
          </tr>
        </thead>
        <tbody className="tabular divide-y divide-concrete-100">
          {calc.rows.map((r) => (
            <tr key={r.sizeMm} className={bad.has(r.sizeMm) ? 'text-red-600' : 'text-graphite-800'}>
              <td className="py-1 pr-3 font-semibold">{formatSize(r.sizeMm, locale)}</td>
              <td className="py-1 pr-3">{formatNumber(r.retainedG, locale)}</td>
              <td className="py-1 pr-3">{formatNumber(r.retainedPct, locale)}</td>
              <td className="py-1 pr-3 font-semibold">{formatNumber(r.passingPct, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-concrete-500">
        {t('aggregate.massBalance')}: %{formatNumber(calc.massBalancePct, locale, 2)}
        {calc.massBalanceWarning ? ` · ${t('aggregate.massBalanceWarning')}` : ''}
      </p>
      {noLimits ? (
        <p className="mt-2 text-xs text-concrete-600">
          {t('aggregate.noLimitsAtTest')} <LimitsLink test={test} />
        </p>
      ) : null}
    </div>
  );
}

function MbDetail({ test }: { test: ClientTest }) {
  const t = useT();
  const locale = useLocale();
  return (
    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
      <div>
        <dt className="text-xs text-concrete-500">{t('aggregate.f.sampleMass')}</dt>
        <dd className="tabular font-semibold">{formatNumber(test.raw.sample_mass_g as number, locale, 2)} g</dd>
      </div>
      <div>
        <dt className="text-xs text-concrete-500">{t('aggregate.f.dyeVolume')}</dt>
        <dd className="tabular font-semibold">{formatNumber(test.raw.dye_volume_ml as number, locale, 1)} ml</dd>
      </div>
      <div>
        <dt className="text-xs text-concrete-500">{t('aggregate.limitUsed')}</dt>
        <dd className="tabular font-semibold">
          {test.calc?.limit != null ? (
            `≤ ${formatNumber(test.calc.limit as number, locale, 2)} g/kg`
          ) : (
            <>
              {t('aggregate.noLimitShort')}
              <span className="mt-1 block text-xs font-normal">
                <LimitsLink test={test} />
              </span>
            </>
          )}
        </dd>
      </div>
    </dl>
  );
}

export function TestList({ tests, canWrite, showAggregate = true }: { tests: ClientTest[]; canWrite: boolean; showAggregate?: boolean }) {
  const t = useT();
  const locale = useLocale();
  return (
    <ul className="divide-y divide-concrete-200">
      {tests.map((test) => (
        <li key={test.id} className="py-1">
          <details className="group">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 marker:hidden hover:bg-concrete-50">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-graphite-900 text-accent-400"
              >
                {test.code === 'AGG_SIEVE' ? <Icons.sieve /> : <Icons.drop />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={test.status === 'invalidated' ? 'block font-semibold text-concrete-400 line-through' : 'block font-semibold text-graphite-900'}>
                  {mainValue(test, locale, t)}
                </span>
                <span className="block text-xs text-concrete-500">
                  {formatDate(locale, test.tested_at, 'short')}
                  {showAggregate ? ` · ${test.aggregate_name}${test.fraction ? ` ${test.fraction}` : ''}` : ''}
                  {test.sample_ref ? ` · ${test.sample_ref}` : ''}
                </span>
              </span>
              <span className="flex flex-wrap gap-2">
                {test.status === 'invalidated' ? null : checks(test) ? (
                  <>
                    <CheckBadge label={t('aggregate.legendStd')} value={checks(test)!.standard.conformity} />
                    <CheckBadge label={t('aggregate.legendOwn')} value={checks(test)!.own.conformity} />
                  </>
                ) : (
                  <ConformityBadge value={test.conformity} />
                )}
                <StatusBadge value={test.status} />
              </span>
            </summary>
            <div className="mx-2 mb-3 rounded-xl border border-concrete-200 bg-concrete-50/60 p-4">
              {test.status === 'invalidated' && test.invalidation_reason ? (
                <Alert tone="warning">
                  {t('aggregate.invalidatedReason')}: {test.invalidation_reason}
                </Alert>
              ) : null}
              {test.code === 'AGG_SIEVE' ? (
                <SieveDetail test={test} />
              ) : test.code === 'AGG_METHYLENE_BLUE' ? (
                <MbDetail test={test} />
              ) : (
                <PhysicalDetail test={test} />
              )}
              {test.device_name ? (
                <p className={test.calibrated ? 'mt-3 text-xs text-concrete-600' : 'mt-3 text-xs font-medium text-amber-700'}>
                  {t('labTests.f.equipment')}: {test.device_name}
                  {test.calibrated ? '' : ` · ${t('labTests.expiredShort')}`}
                </p>
              ) : null}
              {test.notes ? <p className="mt-3 text-sm text-concrete-600">{test.notes}</p> : null}
              {showAggregate ? (
                <Link href={`/dashboard/aggregate/${test.aggregate_source_id}`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent-700 hover:text-accent-600">
                  {t('aggregate.openCard')} <Icons.arrowRight width={16} height={16} />
                </Link>
              ) : null}
              {canWrite ? <TestActions test={test} /> : null}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
