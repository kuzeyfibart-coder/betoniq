import { formatDate, type MessageKey } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { listPlantOptions } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { listFieldInspections, listSamples, nowLocalInput, type FreshMeasurements } from '@/lib/samples';

import { FieldForm } from './field-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.fieldTitle') };
}

type Row = { key: string; at: string; source: 'sample' | 'field'; href?: string; label: string; m: FreshMeasurements; result?: 'pass' | 'fail' | 'observation' };

async function FieldContent() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const [inspections, samples, plants] = await Promise.all([
    listFieldInspections(company.company_id),
    listSamples(company.company_id, 100),
    listPlantOptions(company.company_id),
  ]);
  if (!inspections || !samples) return <Alert tone="error">{t('samples.loadError')}</Alert>;

  const rows: Row[] = [
    ...samples
      .filter((s) => Object.keys(s.field_measurements ?? {}).length > 0)
      .map((s) => ({
        key: `s-${s.id}`,
        at: s.sampled_at,
        source: 'sample' as const,
        href: `/dashboard/samples/${s.id}`,
        label: [s.sample_no, s.concrete_class, s.site_name].filter(Boolean).join(' · '),
        m: s.field_measurements,
      })),
    ...inspections.map((i) => ({
      key: `f-${i.id}`,
      at: i.inspected_at,
      source: 'field' as const,
      label: [i.measurements.concrete_class, i.measurements.site_name, i.measurements.delivery_note_no].filter(Boolean).join(' · ') || t('samples.fieldCheck'),
      m: i.measurements,
      result: i.result,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const n = (v: number | undefined, unit: string, d = 0) => (v != null ? `${formatNumber(v, locale, d)} ${unit}` : '—');

  return (
    <>
      <PageBand
        image="/img/ayak-beton.webp"
        imagePosition="object-[center_70%]"
        title={t('samples.fieldTitle')}
        description={t('samples.fieldIntro')}
        stats={[{ label: t('samples.fieldStat'), value: rows.length }]}
      />
      {permissions.has('field.write') ? (
        <Card className="mb-6">
          <CardHeader title={t('samples.fieldNew')} description={t('samples.fieldNewIntro')} />
          <FieldForm plants={plants} now={nowLocalInput()} />
        </Card>
      ) : null}
      <Card>
        <CardHeader title={t('samples.fieldList')} />
        {rows.length === 0 ? (
          <p className="text-sm text-concrete-500">{t('samples.fieldEmpty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-concrete-500">
                <tr className="border-b border-concrete-200">
                  <th className="py-2 pr-3 font-medium">{t('samples.f.inspectedAt')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.fieldWhat')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.slump')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.concreteTemp')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.air')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.freshDensity')}</th>
                  <th className="py-2 pr-3 font-medium">{t('samples.f.result')}</th>
                </tr>
              </thead>
              <tbody className="tabular divide-y divide-concrete-100">
                {rows.map((r) => (
                  <tr key={r.key}>
                    <td className="py-2.5 pr-3 text-graphite-700">{formatDate(locale, r.at, 'short')}</td>
                    <td className="py-2.5 pr-3">
                      {r.href ? (
                        <Link href={r.href} className="font-semibold text-accent-700 hover:text-accent-600">
                          {r.label}
                        </Link>
                      ) : (
                        <span className="font-semibold text-graphite-900">{r.label}</span>
                      )}
                      <span className="block text-[11px] text-concrete-400">{t(r.source === 'sample' ? 'samples.fromSample' : 'samples.fieldCheck')}</span>
                    </td>
                    <td className="py-2.5 pr-3">{n(r.m.slump_mm, 'mm')}</td>
                    <td className="py-2.5 pr-3">{n(r.m.concrete_temp_c, '°C', 1)}</td>
                    <td className="py-2.5 pr-3">{n(r.m.air_content_pct, '%', 1)}</td>
                    <td className="py-2.5 pr-3">{n(r.m.fresh_density_kg_m3, 'kg/m³')}</td>
                    <td className="py-2.5 pr-3">
                      {r.result ? (
                        <Badge tone={r.result === 'pass' ? 'success' : r.result === 'fail' ? 'danger' : 'neutral'}>
                          {t(`samples.result.${r.result}` as MessageKey)}
                        </Badge>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

export default function FieldPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <FieldContent />
    </Suspense>
  );
}
