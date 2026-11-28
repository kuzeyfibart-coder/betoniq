import { daysLeft, PLAN_LABELS, SUBSCRIPTION_STATUS_LABELS } from '@betoniq/shared';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Alert, Card, CardHeader, PageHeader, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';

export const metadata: Metadata = { title: 'Abonelik' };

function fmt(date: string | null): string {
  return date ? new Date(date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
}

function Usage({ label, used, max }: { label: string; used: number; max: number | null }) {
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="font-medium text-graphite-800">{label}</span>
        <span className="text-concrete-500">
          {used} / {max ?? 'Sınırsız'}
        </span>
      </div>
      {max ? (
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-concrete-100">
          <div className="h-full rounded-full bg-accent-500" style={{ width: `${pct}%` }} />
        </div>
      ) : null}
    </div>
  );
}

async function SubscriptionContent() {
  const { subscription: s } = await requireActiveCompany();
  if (!s) return <Alert tone="error">Abonelik bilgisi bulunamadı.</Alert>;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="Mevcut plan" />
        <dl className="grid gap-5 sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wide text-concrete-500">Plan</dt>
            <dd className="mt-1 text-lg font-bold text-graphite-900">{PLAN_LABELS[s.plan] ?? s.plan}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-concrete-500">Durum</dt>
            <dd className="mt-1 text-lg font-bold text-graphite-900">{SUBSCRIPTION_STATUS_LABELS[s.status] ?? s.status}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-concrete-500">
              {s.status === 'trialing' ? 'Deneme bitişi' : 'Dönem sonu'}
            </dt>
            <dd className="mt-1 text-lg font-bold text-graphite-900">
              {fmt(s.status === 'trialing' ? s.trial_ends_at : s.current_period_end)}
            </dd>
            {s.status === 'trialing' ? (
              <dd className="text-xs text-concrete-500">{daysLeft(s.trial_ends_at)} gün kaldı</dd>
            ) : null}
          </div>
        </dl>
        <div className="mt-6 space-y-4 border-t border-concrete-200 pt-6">
          <Usage label="Aktif tesis" used={Number(s.active_plants)} max={s.max_plants} />
          <Usage label="Kullanıcı (davetli + aktif)" used={Number(s.members)} max={s.max_members} />
        </div>
        {!s.writable ? (
          <div className="mt-6">
            <Alert tone="error">
              Şirketiniz salt okunur modda. Verileriniz silinmez; abonelik başladığında kaldığınız yerden devam edersiniz.
            </Alert>
          </div>
        ) : null}
      </Card>

      <Card>
        <CardHeader title="Abonelik nasıl alınır?" />
        <ol className="list-decimal space-y-2 pl-5 text-sm text-graphite-700">
          <li>BetonIQ mobil uygulamasını telefonunuza indirin.</li>
          <li>Şirket yöneticisi hesabıyla giriş yapın.</li>
          <li>
            <strong>Profil → Abonelik</strong> ekranından planınızı seçin.
          </li>
        </ol>
        <p className="mt-4 text-xs leading-5 text-concrete-500">
          Abonelik, uygulama mağazası (Google Play / App Store) üzerinden alınır ve şirketinize bağlanır; tüm personeliniz web ve mobilde
          kullanmaya devam eder. Mobil uygulamadan satın alma yakında açılacaktır.
        </p>
      </Card>
    </div>
  );
}

export default function SubscriptionPage() {
  return (
    <>
      <PageHeader title="Abonelik" description="Planınız, deneme süreniz ve kullanım sınırları" />
      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <SubscriptionContent />
      </Suspense>
    </>
  );
}
