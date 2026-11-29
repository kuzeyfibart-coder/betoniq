import { daysLeft, PERMISSION_LABELS, PERMISSIONS, ROLE_LABELS } from '@betoniq/shared';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';

import { Card, CardHeader, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';

export const metadata: Metadata = { title: 'Panel' };

const KPI_PLACEHOLDERS = [
  { label: 'Bugün alınan numune', hint: 'Numune modülü' },
  { label: 'Bu hafta kırılacak', hint: '7 / 28 günlük plan' },
  { label: 'Kalibrasyonu yaklaşan cihaz', hint: 'Cihaz yönetimi' },
  { label: 'Açık DÖF', hint: 'Kalite yönetimi' },
];

const MODULES = [
  {
    title: 'Numuneler',
    text: 'Döküm anında numune alın, kür ve kırım takvimini otomatik izleyin.',
    standard: 'TS EN 12350-1 · TS EN 12390-2',
    image: '/img/dokum-oluk.webp',
    position: 'object-center',
  },
  {
    title: 'Laboratuvar',
    text: 'Kırım sonuçları, cihaz kalibrasyonu ve değiştirilemez kayıtlar.',
    standard: 'TS EN 12390-3 · ISO/IEC 17025',
    image: '/img/laboratuvar-cihaz.jpg',
    position: 'object-[30%_center]',
  },
  {
    title: 'Saha kontrol',
    text: 'Çökme, sıcaklık ve hava içeriği ölçümlerini sahada kaydedin.',
    standard: 'TS EN 12350-2 · TS EN 12350-7',
    image: '/img/ayak-beton.webp',
    position: 'object-[center_70%]',
  },
  {
    title: 'Uygunluk ve DÖF',
    text: 'Dayanım uygunluğunu değerlendirin, sapmaları düzeltici faaliyete bağlayın.',
    standard: 'TS EN 206 · ISO 9001',
    image: '/img/ayak-doseme.webp',
    position: 'object-center',
  },
];

async function WelcomeHero() {
  const { company, subscription } = await requireActiveCompany();
  const name = company.display_name ?? company.company_name;
  const trialDays = subscription?.status === 'trialing' ? daysLeft(subscription.trial_ends_at) : null;

  return (
    <section className="relative mb-6 overflow-hidden rounded-xl bg-graphite-950 text-white shadow-sm">
      <Image
        src="/img/dokum-donati.webp"
        alt="Donatı üzerine dökülen taze beton"
        fill
        loading="eager"
        sizes="(min-width: 1280px) 1200px, 100vw"
        className="object-cover object-[center_60%]"
      />
      <div className="absolute inset-0 bg-linear-to-r from-graphite-950 via-graphite-950/85 to-graphite-950/30" />
      <div className="relative flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-400">Hoş geldiniz</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{name}</h1>
          <p className="mt-2 text-sm leading-6 text-concrete-200">
            {ROLE_LABELS[company.role]} olarak oturum açtınız. Ekibinizi ve tesislerinizi kurun; kalite modülleri geldikçe burada
            görünecek.
          </p>
          {trialDays !== null ? (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-lime-400" aria-hidden="true" />
              Deneme süresi: {trialDays} gün kaldı
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/dashboard/team"
            className="inline-flex h-10 items-center rounded-md bg-accent-500 px-4 text-sm font-semibold text-graphite-950 transition-colors hover:bg-accent-400"
          >
            Ekibi davet et
          </Link>
          <Link
            href="/dashboard/plants"
            className="inline-flex h-10 items-center rounded-md border border-white/25 bg-white/5 px-4 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/15"
          >
            Tesisleri yönet
          </Link>
        </div>
      </div>
    </section>
  );
}

async function PermissionsCard() {
  const { company, permissions } = await requireActiveCompany();
  return (
    <Card>
      <CardHeader title="Yetkileriniz" description={ROLE_LABELS[company.role]} />
      <ul className="space-y-1.5 text-sm">
        {PERMISSIONS.map((p) => (
          <li key={p} className="flex items-center gap-2">
            <span
              className={permissions.has(p) ? 'h-2 w-2 rounded-full bg-accent-500' : 'h-2 w-2 rounded-full bg-concrete-300'}
              aria-hidden="true"
            />
            <span className={permissions.has(p) ? 'text-graphite-800' : 'text-concrete-400'}>
              {PERMISSION_LABELS[p]}
              <span className="sr-only">{permissions.has(p) ? ' (var)' : ' (yok)'}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-concrete-500">Yetkiler veritabanında doğrulanır; bu liste yalnızca bilgilendirme amaçlıdır.</p>
    </Card>
  );
}

export default function DashboardPage() {
  return (
    <>
      <Suspense fallback={<Skeleton className="mb-6 h-56 w-full rounded-xl" />}>
        <WelcomeHero />
      </Suspense>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPI_PLACEHOLDERS.map((k) => (
          <Card key={k.label} className="p-5">
            <p className="text-sm font-medium text-concrete-500">{k.label}</p>
            <p className="font-display tabular mt-3 text-3xl font-bold text-concrete-300">—</p>
            <p className="mt-1 text-xs text-concrete-400">{k.hint} · yakında</p>
          </Card>
        ))}
      </div>

      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-graphite-900">Kalite modülleri</h2>
          <p className="mt-1 text-sm text-concrete-500">Sıradaki sürümlerde açılacak. Her hesap ilgili TS EN standardına dayanır.</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          {MODULES.map((m) => (
            <article key={m.title} className="group relative flex min-h-60 flex-col justify-end overflow-hidden rounded-xl bg-graphite-950 text-white">
              <Image
                src={m.image}
                alt=""
                fill
                sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                className={`object-cover ${m.position} transition-transform duration-500 group-hover:scale-105`}
              />
              <div className="absolute inset-0 bg-linear-to-t from-graphite-950 via-graphite-950/70 to-graphite-950/10" />
              <span className="absolute top-3 right-3 rounded-full bg-graphite-950/70 px-2.5 py-1 text-[11px] font-semibold text-accent-400 backdrop-blur-sm">
                Yakında
              </span>
              <div className="relative p-5">
                <h3 className="text-lg font-bold">{m.title}</h3>
                <p className="mt-1 text-sm leading-6 text-concrete-200">{m.text}</p>
                <p className="mt-3 text-[11px] font-medium tracking-wide text-cyan-300">{m.standard}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="space-y-6">
          <Suspense fallback={<Skeleton className="h-72" />}>
            <PermissionsCard />
          </Suspense>
          <div className="rounded-xl border border-dashed border-concrete-300 bg-concrete-50 p-4 text-sm text-concrete-500">
            EBİS kayıtları yalnızca <strong>manuel takip</strong> amaçlıdır; resmi EBİS sistemiyle otomatik entegrasyon bulunmamaktadır.
          </div>
        </div>
      </div>
    </>
  );
}
