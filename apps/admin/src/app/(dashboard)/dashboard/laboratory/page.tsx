import { formatDate } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton, cx } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { dueOn, listPendingSpecimens, todayTr } from '@/lib/samples';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('samples.labTitle') };
}

type Group = {
  key: string;
  sampleId: string;
  sampleNo: string;
  age: number;
  due: string;
  count: number;
  label: string;
};

async function LabContent() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const pending = await listPendingSpecimens(company.company_id);
  if (!pending) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const { today } = todayTr();
  const in7 = new Date(Date.parse(`${today}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);

  const map = new Map<string, Group>();
  for (const p of pending) {
    if (!p.planned_test_age_days || p.sample.status === 'cancelled') continue;
    const key = `${p.sample_id}-${p.planned_test_age_days}`;
    const g = map.get(key);
    if (g) g.count += 1;
    else
      map.set(key, {
        key,
        sampleId: p.sample_id,
        sampleNo: p.sample.sample_no,
        age: p.planned_test_age_days,
        due: dueOn(p.sample.sampled_at, p.planned_test_age_days),
        count: 1,
        label: [p.sample.concrete_class, p.sample.customer_name, p.sample.site_name].filter(Boolean).join(' · '),
      });
  }
  const groups = [...map.values()].sort((a, b) => a.due.localeCompare(b.due) || a.sampleNo.localeCompare(b.sampleNo));
  const late = groups.filter((g) => g.due < today);
  const todays = groups.filter((g) => g.due === today);
  const soon = groups.filter((g) => g.due > today && g.due <= in7);
  const later = groups.filter((g) => g.due > in7);
  const canTest = permissions.has('lab.write');

  const section = (title: string, items: Group[], tone: 'danger' | 'warning' | 'accent' | 'neutral', empty: string) => (
    <Card>
      <CardHeader title={title} action={<Badge tone={tone}>{items.length}</Badge>} />
      {items.length === 0 ? (
        <p className="text-sm text-concrete-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-concrete-200">
          {items.map((g) => (
            <li key={g.key} className="flex flex-wrap items-center gap-4 py-3">
              <span
                className={cx(
                  'flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl font-display font-bold',
                  tone === 'danger' ? 'bg-red-50 text-red-700' : tone === 'warning' ? 'bg-amber-50 text-amber-800' : 'bg-graphite-900 text-accent-400',
                )}
              >
                <span className="text-lg leading-none">{g.age}</span>
                <span className="text-[10px] font-medium">{t('samples.dayShort')}</span>
              </span>
              <span className="min-w-0 flex-1">
                <Link href={`/dashboard/samples/${g.sampleId}`} className="font-display font-bold text-graphite-900 hover:text-accent-700">
                  {g.sampleNo}
                </Link>
                <span className="block text-sm text-concrete-500">
                  {formatDate(locale, `${g.due}T12:00:00Z`, 'short')} · {t('samples.specimensCount', { count: g.count })}
                  {g.label ? ` · ${g.label}` : ''}
                </span>
              </span>
              {canTest ? (
                <Link
                  href={`/dashboard/laboratory/test?sample=${g.sampleId}&age=${g.age}`}
                  className="press inline-flex h-9 items-center gap-2 rounded-lg bg-accent-500 px-3 text-sm font-semibold text-graphite-950 hover:bg-accent-400"
                >
                  <Icons.lab width={16} height={16} /> {t('samples.enterResults')}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  return (
    <>
      <PageBand
        image="/img/lab-sicaklik.jpg"
        title={t('samples.labTitle')}
        description={t('samples.labIntro')}
        stats={[
          { label: t('samples.late'), value: late.length },
          { label: t('samples.today'), value: todays.length },
          { label: t('samples.next7'), value: soon.length },
        ]}
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {section(t('samples.late'), late, 'danger', t('samples.noneLate'))}
        {section(t('samples.today'), todays, 'warning', t('samples.noneToday'))}
        {section(t('samples.next7'), soon, 'accent', t('samples.noneSoon'))}
        {section(t('samples.laterTitle'), later, 'neutral', t('samples.noneLater'))}
      </div>
    </>
  );
}

export default function LaboratoryPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <LabContent />
    </Suspense>
  );
}
