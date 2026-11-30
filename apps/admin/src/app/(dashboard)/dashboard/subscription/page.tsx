import { daysLeft, formatDate, type Locale, type Translator } from '@betoniq/shared';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('subscription.metaTitle') };
}



function Usage({ label, used, max, t }: { label: string; used: number; max: number | null; t: Translator }) {
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0;
  const full = max !== null && used >= max;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm font-medium text-graphite-800">{label}</span>
        <span className="font-display tabular text-lg font-bold text-graphite-900">
          {used}
          <span className="ml-1 text-sm font-medium text-concrete-500">/ {max ?? t('common.unlimited')}</span>
        </span>
      </div>
      {max ? (
        <div className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-concrete-100">
          <div className={full ? 'h-full rounded-full bg-amber-500' : 'h-full rounded-full bg-accent-500'} style={{ width: `${pct}%` }} />
          {Array.from({ length: Math.max(0, Math.min(max, 20) - 1) }, (_, i) => (
            <span key={i} className="absolute inset-y-0 w-px bg-white/70" style={{ left: `${((i + 1) / Math.min(max, 20)) * 100}%` }} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

const STEPS = ['subscription.step1', 'subscription.step2', 'subscription.step3'] as const;

async function SubscriptionContent() {
  const [{ subscription: s }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  if (!s) return <Alert tone="error">{t('subscription.notFound')}</Alert>;
  const fmt = (date: string | null) => formatDate(locale as Locale, date);
  const trialing = s.status === 'trialing';

  return (
    <>
      <PageBand
        image="/img/pompa-gunbatimi.webp"
        imagePosition="object-[30%_center]"
        title={t('subscription.title')}
        description={t('subscription.intro')}
        stats={[
          { label: t('subscription.statPlan'), value: t(`plans.${s.plan as 'trial' | 'plant_1' | 'plant_3' | 'unlimited'}`) },
          trialing
            ? { label: t('subscription.statTrialLeft'), value: daysLeft(s.trial_ends_at), suffix: t('subscription.daysUnit') }
            : { label: t('subscription.statPeriodEnd'), value: fmt(s.current_period_end) },
        ]}
      />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={t('subscription.usageTitle')}
            description={trialing ? t('subscription.trialEnds', { date: fmt(s.trial_ends_at) }) : undefined}
            action={
              <Badge tone={s.writable ? (trialing ? 'warning' : 'success') : 'neutral'}>
                {t(`subscriptionStatus.${s.status as 'trialing' | 'active' | 'past_due' | 'canceled' | 'expired'}`)}
              </Badge>
            }
          />
          <div className="space-y-6">
            <Usage label={t('subscription.activePlants')} used={Number(s.active_plants)} max={s.max_plants} t={t} />
            <Usage label={t('subscription.users')} used={Number(s.members)} max={s.max_members} t={t} />
          </div>
          {!s.writable ? (
            <div className="mt-6">
              <Alert tone="error">
                {t('subscription.readOnly')}
              </Alert>
            </div>
          ) : null}
        </Card>

        <Card>
          <CardHeader title={t('subscription.howTitle')} />
          <ol className="space-y-4">
            {STEPS.map((step, i) => (
              <li key={step} className="flex gap-3 text-sm text-graphite-700">
                <span className="font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-graphite-900 text-xs font-bold text-accent-400">
                  {i + 1}
                </span>
                <span className="pt-1">{t(step)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-5 border-t border-concrete-200 pt-4 text-xs leading-5 text-concrete-500">
            {t('subscription.paymentNote')}
          </p>
        </Card>
      </div>
    </>
  );
}

export default function SubscriptionPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full rounded-2xl" />}>
      <SubscriptionContent />
    </Suspense>
  );
}
