import { checkSlump } from '@betoniq/calculations';
import { formatDate } from '@betoniq/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { listAggregates, listTests } from '@/lib/aggregate';
import { listDevices } from '@/lib/equipment';
import { requireActiveCompany } from '@/lib/auth';
import { volumes } from '@/lib/conformity';
import { getLocale, getT } from '@/lib/i18n';
import { predictions, strengthPoints } from '@/lib/insights';
import { listNonconformities } from '@/lib/quality';
import { listDueGroups, listForConformity, listSamples, todayTr } from '@/lib/samples';

import { formatNumber } from './aggregate-charts';
import { Icons, type IconName } from './icons';
import { Card, CardHeader, cx } from './ui';

type Item = { key: string; href: string; title: string; meta: string; tone: 'danger' | 'warning' | 'accent' | 'neutral' };

function Kpi({ label, value, tone, href, icon }: { label: string; value: number; tone: Item['tone']; href: string; icon: IconName }) {
  const Icon = Icons[icon];
  const tones = {
    danger: 'bg-red-50 text-red-700',
    warning: 'bg-amber-50 text-amber-800',
    accent: 'bg-accent-100 text-accent-700',
    neutral: 'bg-concrete-100 text-concrete-500',
  } as const;
  return (
    <Link href={href} className="lift flex items-center gap-4 rounded-2xl border border-concrete-200 bg-white p-4 hover:border-concrete-300">
      <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', value > 0 ? tones[tone] : tones.neutral)}>
        <Icon />
      </span>
      <span>
        <span className="font-display tabular block text-3xl font-bold text-graphite-900">{value}</span>
        <span className="block text-xs text-concrete-500">{label}</span>
      </span>
    </Link>
  );
}

function List({ title, items, empty, action }: { title: string; items: Item[]; empty: string; action?: ReactNode }) {
  const dot = { danger: 'bg-red-500', warning: 'bg-amber-500', accent: 'bg-accent-500', neutral: 'bg-concrete-400' } as const;
  return (
    <Card>
      <CardHeader title={title} action={action} />
      {items.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-emerald-700">
          <Icons.check width={16} height={16} /> {empty}
        </p>
      ) : (
        <ul className="divide-y divide-concrete-100">
          {items.slice(0, 8).map((i) => (
            <li key={i.key}>
              <Link href={i.href} className="-mx-2 flex items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-concrete-50">
                <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', dot[i.tone])} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-graphite-900">{i.title}</span>
                  <span className="block text-xs text-concrete-500">{i.meta}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** "Bugün": what needs attention today, filtered by the member's permissions. */
export async function TodayPanel() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const lab = permissions.has('lab.write') || permissions.has('lab.approve');
  const quality = permissions.has('quality.write') || permissions.has('lab.approve');
  const agg = permissions.has('aggregate.write') || permissions.has('lab.approve');
  const site = permissions.has('samples.write') || permissions.has('field.write');
  const { today, now } = todayTr();
  const id = company.company_id;

  const equip = permissions.has('devices.manage') || lab || agg;
  const [pending, history, ncs, aggregates, aggTests, recent, devices] = await Promise.all([
    lab || site ? listDueGroups(id, today) : Promise.resolve([]),
    lab || quality ? listForConformity(id, 365) : Promise.resolve([]),
    quality ? listNonconformities(id) : Promise.resolve([]),
    agg ? listAggregates(id) : Promise.resolve([]),
    agg ? listTests(id, { limit: 300 }) : Promise.resolve([]),
    site || quality ? listSamples(id, 1000, new Date(now - 7 * 86_400_000).toISOString()) : Promise.resolve([]),
    equip ? listDevices(id, today) : Promise.resolve([]),
  ]);

  // Crushing: groups due today or earlier come straight from the database.
  const crush = (pending ?? []).map((p) => ({
    sampleId: p.sample_id,
    no: p.sample_no,
    age: p.age_days,
    due: p.due_on,
    count: p.specimen_count,
    label: [p.concrete_class, p.site_name].filter(Boolean).join(' · '),
  }));
  const late = crush.filter((g) => g.due < today);
  const todays = crush.filter((g) => g.due === today);
  const crushItems: Item[] = crush.map((g) => ({
    key: `c-${g.sampleId}-${g.age}`,
    href: `/dashboard/laboratory/test?sample=${g.sampleId}&age=${g.age}`,
    title: `${g.no} · ${t('samples.ageDays', { age: g.age })}`,
    meta: `${g.due < today ? t('samples.late') : t('samples.today')} · ${t('samples.specimensCount', { count: g.count })}${g.label ? ` · ${g.label}` : ''}`,
    tone: g.due < today ? 'danger' : 'warning',
  }));

  // Strength risk & conformity
  const points = strengthPoints(history ?? []);
  const preds = predictions(points).filter((p) => p.prediction.risk !== 'ok');
  const since30 = new Date(now - 30 * 86_400_000 + 3 * 3600_000).toISOString().slice(0, 10);
  const badVolumes = volumes(history ?? []).filter((v) => v.day >= since30 && v.group?.conformity === 'nonconforming');
  const alertItems: Item[] = [
    ...badVolumes.map((v) => ({
      key: `v-${v.key}`,
      href: `/dashboard/samples/${v.samples[0]!.id}`,
      title: t('today.nonconformingVolume', { cls: v.concreteClass, site: v.site ?? '—' }),
      meta: `${formatDate(locale, `${v.day}T12:00:00Z`, 'short')} · fcm ${formatNumber(v.group?.fcm ?? 0, locale, 1)} MPa`,
      tone: 'danger' as const,
    })),
    ...preds.map((p) => ({
      key: `p-${p.id}`,
      href: `/dashboard/samples/${p.id}`,
      title: t(p.prediction.risk === 'high' ? 'today.riskHigh' : 'today.riskWatch', { no: p.no, cls: p.concreteClass }),
      meta: t('today.predLine', {
        f7: formatNumber(p.r7 ?? 0, locale, 1),
        pred: formatNumber(p.prediction.predicted, locale, 1),
        fck: p.fck ?? '—',
      }),
      tone: p.prediction.risk === 'high' ? ('danger' as const) : ('warning' as const),
    })),
  ];

  // Slump out of class (last 7 days)
  const since7 = new Date(now - 7 * 86_400_000).toISOString();
  const slumpItems: Item[] = (recent ?? [])
    .filter((s) => s.sampled_at >= since7)
    .map((s) => ({ s, c: checkSlump(s.field_measurements.slump_mm, s.consistency_class) }))
    .filter((x) => x.c === 'low' || x.c === 'high')
    .map(({ s }) => ({
      key: `s-${s.id}`,
      href: `/dashboard/samples/${s.id}`,
      title: t('today.slumpOut', { no: s.sample_no, slump: s.field_measurements.slump_mm ?? 0, cls: s.consistency_class ?? '' }),
      meta: [s.site_name, formatDate(locale, s.sampled_at, 'short')].filter(Boolean).join(' · '),
      tone: 'warning' as const,
    }));

  // CAPA
  const ncList = ncs ?? [];
  const openNcs = ncList.filter((n) => n.status !== 'closed' && n.status !== 'cancelled');
  const ncItems: Item[] = openNcs.flatMap((n) =>
    n.corrective_actions
      .filter((a) => a.due_on && a.due_on <= today && (a.status === 'planned' || a.status === 'in_progress'))
      .map((a) => ({
        key: `a-${a.id}`,
        href: `/dashboard/quality/${n.id}`,
        title: `${n.nc_no} · ${n.title}`,
        meta: t(a.due_on! < today ? 'today.actionLate' : 'today.actionToday', { date: formatDate(locale, `${a.due_on}T12:00:00Z`, 'short') }),
        tone: a.due_on! < today ? ('danger' as const) : ('warning' as const),
      })),
  );

  // Aggregates overdue
  const validTests = (aggTests ?? []).filter((x) => x.status !== 'invalidated');
  const aggItems: Item[] = (aggregates ?? [])
    .filter((a) => a.is_active && a.test_interval_days)
    .map((a) => ({ a, last: validTests.find((x) => x.aggregate_source_id === a.id) }))
    .filter(({ a, last }) => !last?.tested_at || now - Date.parse(last.tested_at) > a.test_interval_days! * 86_400_000)
    .map(({ a, last }) => ({
      key: `g-${a.id}`,
      href: `/dashboard/aggregate/${a.id}`,
      title: t('today.aggOverdue', { name: a.name }),
      meta: last?.tested_at ? t('today.lastTest', { date: formatDate(locale, last.tested_at, 'short') }) : t('today.neverTested'),
      tone: 'warning' as const,
    }));

  // Equipment whose calibration is expired, expiring within 30 days, or missing
  const equipItems: Item[] = (devices ?? [])
    .filter((d) => d.status === 'active' && d.cal !== 'valid')
    .sort((a, b) => (a.calibration_due_on ?? '').localeCompare(b.calibration_due_on ?? ''))
    .map((d) => {
      const date = d.calibration_due_on ? formatDate(locale, `${d.calibration_due_on}T12:00:00Z`, 'short') : '';
      return {
        key: `e-${d.id}`,
        href: `/dashboard/laboratory/equipment/${d.id}`,
        title: t(d.cal === 'expired' ? 'today.equipExpired' : d.cal === 'expiring' ? 'today.equipExpiring' : 'today.equipNone', { name: d.name, date }),
        meta: t('today.equipMeta'),
        tone: d.cal === 'expiring' ? ('warning' as const) : ('danger' as const),
      };
    });

  return (
    <section className="mb-8 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {lab || site ? <Kpi label={t('today.kpiToday')} value={todays.length} tone="warning" href="/dashboard/laboratory" icon="lab" /> : null}
        {lab || site ? <Kpi label={t('today.kpiLate')} value={late.length} tone="danger" href="/dashboard/laboratory" icon="lab" /> : null}
        {lab || quality ? <Kpi label={t('today.kpiRisk')} value={alertItems.length} tone="danger" href="/dashboard/strength" icon="check" /> : null}
        {quality ? <Kpi label={t('today.kpiNc')} value={openNcs.length} tone="warning" href="/dashboard/quality" icon="quality" /> : null}
        {agg && !quality ? <Kpi label={t('today.kpiAgg')} value={aggItems.length} tone="warning" href="/dashboard/aggregate" icon="aggregate" /> : null}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {lab || site ? <List title={t('today.crushTitle')} items={crushItems} empty={t('today.crushEmpty')} /> : null}
        {lab || quality ? <List title={t('today.alertsTitle')} items={[...alertItems, ...slumpItems]} empty={t('today.alertsEmpty')} /> : null}
        {quality ? <List title={t('today.capaTitle')} items={ncItems} empty={t('today.capaEmpty')} /> : null}
        {equip ? <List title={t('today.equipTitle')} items={equipItems} empty={t('today.equipEmpty')} /> : null}
        {agg ? <List title={t('today.aggTitle')} items={aggItems} empty={t('today.aggEmpty')} /> : null}
        {!lab && !quality && site ? <List title={t('today.slumpTitle')} items={slumpItems} empty={t('today.alertsEmpty')} /> : null}
      </div>
    </section>
  );
}

export function TodayPanelSkeleton() {
  return <div className="mb-8 h-64 animate-pulse rounded-2xl bg-concrete-200" />;
}

