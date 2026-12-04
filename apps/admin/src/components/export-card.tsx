import type { MessageKey } from '@betoniq/shared';

import { Button, Card, CardHeader, Field, Input } from '@/components/ui';
import { getT } from '@/lib/i18n';

const OPTIONS: { value: string; perms: string[] }[] = [
  { value: 'samples', perms: ['samples.write', 'lab.write', 'lab.approve', 'quality.write'] },
  { value: 'compression', perms: ['lab.write', 'lab.approve', 'quality.write', 'reports.run'] },
  { value: 'conformity', perms: ['lab.approve', 'quality.write', 'reports.run'] },
  { value: 'aggregate', perms: ['aggregate.write', 'lab.approve', 'quality.write', 'reports.run'] },
  { value: 'equipment', perms: ['devices.manage', 'lab.write', 'aggregate.write', 'lab.approve'] },
];

const selectClass =
  'block h-10 w-full rounded-md border border-concrete-300 bg-white px-3 text-sm text-graphite-900 shadow-sm focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/30';

/** Excel / CSV download options. A plain GET form: the route handler checks permissions again. */
export async function ExportCard({ permissions, defaultDataset }: { permissions: ReadonlySet<string>; defaultDataset?: string }) {
  const t = await getT();
  const allowed = OPTIONS.filter((o) => o.perms.some((p) => permissions.has(p)));
  if (allowed.length === 0) return null;
  return (
    <Card className="print:hidden">
      <CardHeader title={t('exportData.title')} description={t('exportData.intro')} />
      <form action="/dashboard/export/data" method="get" className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label={t('exportData.dataset')} name="dataset">
          <select id="dataset" name="dataset" defaultValue={defaultDataset ?? allowed[0]!.value} className={selectClass}>
            {allowed.map((o) => (
              <option key={o.value} value={o.value}>
                {t(`exportData.datasets.${o.value}` as MessageKey)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('exportData.format')} name="format">
          <select id="format" name="format" defaultValue="xlsx" className={selectClass}>
            <option value="xlsx">{t('exportData.formatXlsx')}</option>
            <option value="csv">{t('exportData.formatCsv')}</option>
          </select>
        </Field>
        <Field label={t('exportData.from')} name="from" hint={t('exportData.rangeHint')}>
          <Input type="date" name="from" />
        </Field>
        <Field label={t('exportData.to')} name="to">
          <Input type="date" name="to" />
        </Field>
        <Button type="submit" variant="dark">
          {t('exportData.download')}
        </Button>
      </form>
    </Card>
  );
}
