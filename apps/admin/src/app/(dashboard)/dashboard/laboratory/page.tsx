import { formatDate } from '@betoniq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton, cx } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { listDueGroups, todayTr } from '@/lib/samples';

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
  const { today } = todayTr();
  const in7 = new Date(Date.parse(`${today}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  const in60 = new Date(Date.parse(`${today}T12:00:00Z`) + 60 * 86_400_000).toISOString().slice(0, 10);
  // Everything due within 60 days; "later" is shown as a count-limited list.
  const due = await listDueGroups(company.company_id, in60);
  if (!due) return <Alert tone="error">{t('samples.loadError')}</Alert>;

  const groups: Group[] = due.map((d) => ({
    key: `${d.sample_id}-${d.age_days}`,
    sampleId: d.sample_id,
    sampleNo: d.sample_no,
    age: d.age_days,
    due: d.due_on,
    count: d.specimen_count,
    label: [d.concrete_class, d.customer_name, d.site_name].filter(Boolean).join(' · '),
  }));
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
