import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { Badge, Card, CardHeader, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { CAL_TONE, getDevice } from '@/lib/equipment';
import { getLocale, getT } from '@/lib/i18n';
import { todayTr } from '@/lib/samples';

import { CalibrationForm } from '../equipment-forms';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('equipment.metaTitle') };
}

async function DeviceContent({ params }: { params: Promise<{ id: string }> }) {
  const [{ company, permissions }, t, locale, { id }] = await Promise.all([requireActiveCompany(), getT(), getLocale(), params]);
  const { today } = todayTr();
  const found = await getDevice(company.company_id, id, today);
  if (!found) notFound();
  const { device: d, calibrations } = found;
  const canManage = permissions.has('devices.manage');

  return (
    <>
      <Link href="/dashboard/laboratory/equipment" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-accent-700 hover:text-accent-600">
        <Icons.arrowRight width={16} height={16} className="rotate-180" /> {t('equipment.back')}
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold text-graphite-900">{d.name}</h1>
        <Badge tone={CAL_TONE[d.cal]}>{t(`equipment.cal.${d.cal}` as MessageKey)}</Badge>
        {d.status !== 'active' ? <Badge tone="neutral">{t(`equipment.status.${d.status}` as MessageKey)}</Badge> : null}
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
              {(
                [
                  ['equipment.f.type', t(`equipment.type.${d.device_type}` as MessageKey)],
                  ['equipment.f.manufacturer', d.manufacturer],
                  ['equipment.f.model', d.model],
                  ['equipment.f.serial', d.serial_no],
                  ['equipment.f.asset', d.asset_tag],
                  ['equipment.f.interval', d.calibration_interval_months],
                  ['equipment.last', d.last_calibrated_on ? formatDate(locale, `${d.last_calibrated_on}T12:00:00Z`, 'short') : null],
                  ['equipment.next', d.calibration_due_on ? formatDate(locale, `${d.calibration_due_on}T12:00:00Z`, 'short') : null],
                ] as [MessageKey, string | number | null][]
              ).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-concrete-500">{t(label)}</dt>
                  <dd className="font-semibold text-graphite-900">{value ?? '—'}</dd>
                </div>
              ))}
            </dl>
            {d.notes ? <p className="mt-4 text-sm text-concrete-600">{d.notes}</p> : null}
          </Card>
          <Card>
            <CardHeader title={t('equipment.history')} />
            {calibrations.length === 0 ? (
              <p className="text-sm text-concrete-500">{t('equipment.noHistory')}</p>
            ) : (
              <ul className="divide-y divide-concrete-200">
                {calibrations.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-4 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-graphite-900">
                        {formatDate(locale, `${c.calibrated_on}T12:00:00Z`, 'short')} → {formatDate(locale, `${c.due_on}T12:00:00Z`, 'short')}
                      </span>
                      <span className="block text-sm text-concrete-500">
                        {[c.certificate_no, c.provider].filter(Boolean).join(' · ') || '—'}
                      </span>
                      {c.notes ? <span className="block text-sm text-concrete-500">{c.notes}</span> : null}
                    </span>
                    <Badge tone={c.result === 'fail' ? 'danger' : c.result === 'adjusted' ? 'warning' : 'success'}>
                      {t(`equipment.resultName.${c.result}` as MessageKey)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        {canManage ? (
          <Card className="xl:sticky xl:top-24">
            <CardHeader title={t('equipment.addCal')} />
            <CalibrationForm deviceId={d.id} intervalMonths={d.calibration_interval_months} today={today} />
          </Card>
        ) : null}
      </div>
    </>
  );
}

export default function DevicePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <DeviceContent params={params} />
    </Suspense>
  );
}
