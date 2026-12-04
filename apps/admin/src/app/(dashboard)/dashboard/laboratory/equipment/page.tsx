import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { CrewArt, EmptyState, SpecimensArt } from '@/components/illustrations';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { CAL_TONE, listDevices } from '@/lib/equipment';
import { getLocale, getT } from '@/lib/i18n';
import { todayTr } from '@/lib/samples';

import { NewDeviceForm } from './equipment-forms';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('equipment.metaTitle') };
}

async function EquipmentContent() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const { today } = todayTr();
  const devices = await listDevices(company.company_id, today);
  if (!devices) return <Alert tone="error">{t('equipment.loadError')}</Alert>;
  const canManage = permissions.has('devices.manage');
  const active = devices.filter((d) => d.status === 'active');

  return (
    <>
      <PageBand
        image="/img/lab-sicaklik.jpg"
        title={t('equipment.title')}
        description={t('equipment.intro')}
        stats={[
          { label: t('equipment.statCount'), value: active.length },
          { label: t('equipment.statExpiring'), value: active.filter((d) => d.cal === 'expiring').length },
          { label: t('equipment.statExpired'), value: active.filter((d) => d.cal === 'expired' || d.cal === 'none').length },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t('equipment.listTitle')} />
          {devices.length === 0 ? (
            <EmptyState art={<SpecimensArt />} title={t('equipment.empty')} text={canManage ? t('equipment.intro') : t('equipment.readOnly')} />
          ) : (
            <ul className="divide-y divide-concrete-200">
              {devices.map((d) => (
                <li key={d.id}>
                  <Link href={`/dashboard/laboratory/equipment/${d.id}`} className="lift -mx-2 flex flex-wrap items-center gap-4 rounded-xl px-2 py-4 hover:bg-concrete-50">
                    <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-graphite-900 text-accent-400">
                      <Icons.lab />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-semibold text-graphite-900">
                        {d.name}
                        {d.status !== 'active' ? <Badge tone="neutral">{t(`equipment.status.${d.status}` as MessageKey)}</Badge> : null}
                      </span>
                      <span className="mt-0.5 block text-sm text-concrete-500">
                        {t(`equipment.type.${d.device_type}` as MessageKey)}
                        {d.serial_no ? ` · ${d.serial_no}` : ''}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <Badge tone={CAL_TONE[d.cal]}>{t(`equipment.cal.${d.cal}` as MessageKey)}</Badge>
                      {d.calibration_due_on ? (
                        <span className="text-[11px] text-concrete-400">
                          {t('equipment.next')}: {formatDate(locale, `${d.calibration_due_on}T12:00:00Z`, 'short')}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="xl:sticky xl:top-24">
          <CardHeader title={t('equipment.add')} />
          {canManage ? <NewDeviceForm /> : <EmptyState art={<CrewArt />} title={t('team.adminRequiredTitle')} text={t('equipment.readOnly')} />}
        </Card>
      </div>
    </>
  );
}

export default function EquipmentPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <EquipmentContent />
    </Suspense>
  );
}
