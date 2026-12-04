'use client';

import type { MessageKey } from '@betoniq/shared';

import { formatDate } from '@betoniq/shared';

import { useLocale, useT } from '@/components/i18n-provider';
import { Field } from '@/components/ui';

export type DeviceOptionClient = { id: string; label: string; cal: 'valid' | 'expiring' | 'expired' | 'none'; dueOn: string | null };

const selectClass =
  'block h-10 w-full rounded-md border border-concrete-300 bg-white px-3 text-sm text-graphite-900 shadow-sm focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/30';

/**
 * "Equipment used" select. The chosen device is stored with the test and tied to
 * the calibration valid on the test day; expired ones are marked but allowed.
 */
export function DeviceSelect({ devices, defaultValue = '', labelKey = 'labTests.f.equipment' }: { devices: DeviceOptionClient[]; defaultValue?: string; labelKey?: MessageKey }) {
  const t = useT();
  const locale = useLocale();
  if (devices.length === 0) return null;
  return (
    <Field label={t(labelKey)} name="device_id" hint={t('labTests.equipmentHint')}>
      <select id="device_id" name="device_id" defaultValue={defaultValue} className={selectClass}>
        <option value="">{t('labTests.noEquipment')}</option>
        {devices.map((d) => (
          <option key={d.id} value={d.id}>
            {d.label}
            {d.cal === 'expired' || d.cal === 'none'
              ? ` — ${t('labTests.expiredShort')}`
              : d.dueOn
                ? ` — ${formatDate(locale, `${d.dueOn}T12:00:00Z`, 'short')}`
                : ''}
          </option>
        ))}
      </select>
    </Field>
  );
}
