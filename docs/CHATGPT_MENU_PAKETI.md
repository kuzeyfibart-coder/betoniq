# BetonIQ: menü ve arayüz tasarımı için ChatGPT paketi

> Bu dosyayı olduğu gibi ChatGPT'ye yapıştırabilirsin. Gizli anahtar veya şifre içermez; yalnızca menü ve görünümle ilgili kod var.

## 1. ChatGPT'ye söylenecek istek (kopyala)

Aşağıda BetonIQ adlı bir beton kalite yönetimi uygulamasının menü ve arayüz kodu var (web paneli: Next.js 16 + Tailwind v4; mobil: Expo / React Native). Kullanıcılar hazır beton tesisi çalışanları: şantiyede numune alan saha personeli, laboratuvar teknisyeni (kırım, agrega deneyi), kalite müdürü ve şirket yöneticisi. Uygulama Türkçe ve İngilizce, ileride mağazada satılacak (abonelik).

Benden istediğim:
1. **Menü yapısını eleştir.** Bölümlerin sırası, adları ve gruplaması iş akışına uyuyor mu? Eksik veya fazla bir şey var mı?
2. **Görsel tasarım önerileri ver.** Kenar menü, üst çubuk, ana ekran ve mobil alt sekmeler için somut fikirler (yerleşim, ikonlar, durum göstergeleri, vurgu renkleri, boş ve yüklenme durumları, karanlık tema).
3. **Eksik özellik önerileri ver.** Benzer ürünlerde (COMMANDqc, Giatec SmartMix gibi) olup bizde olmayanlar.
4. Önerilerini **kısa bir öncelik listesiyle** bitir: önce yapılması gereken 5 şey.

Kısıtlar: Her yazı Türkçe ve İngilizce olmalı. Standart kodları (TS EN ...) arayüzde süs olarak kullanmıyoruz; yalnızca hesap ve rapor kayıtlarında geçer. Her kullanıcı yalnızca yetkisi olan menüleri görür. Marka: gece mavisi, camgöbeği, limon vurgu; Space Grotesk başlık, Inter metin.

## 2. Ürünün kısa özeti

Akış: **Şantiye** (numune al, saha kontrol) → **Laboratuvar** (kırım takvimi, agrega, elek analizi, metilen mavisi) → **Kalite** (uygunluk, dayanım analizi, DÖF, raporlar, EBİS takibi). Ayrıca **Üretim** (sevkiyat, reçeteler, müşteriler) ve **Yönetim** (ekip, tesisler, ayarlar, abonelik, profil).

- **Panel ("Bugün"):** o günün işleri: bugün kırılacak ve geciken kırımlar, uyarılar (fck altı sonuç, kıvam dışı çökme, riskli 7→28 gün tahmini), termini gelen DÖF faaliyetleri, deneyi geciken agregalar.
- **Numune:** irsaliye + müşteri + şantiye + taze beton ölçümleri + küp planı tek formda; kırım tarihleri otomatik.
- **Uygunluk:** TS 13515'e göre aynı gün, aynı şantiye ve aynı beton sınıfındaki numuneler bir grup sayılır; 28 günlük sonuçlarla kabul kararı verilir.
- **Rol bazlı menü:** saha operatörü yalnızca Şantiye'yi; laboratuvar teknisyeni Şantiye ve Laboratuvar'ı; kalite müdürü ve yönetici hepsini görür.
- **Mobil alt sekmeler:** Panel, Numune al, Kırım, Profil.

## 3. Menü yapısı ve kodu

### Menü tanımı (bölümler, öğeler, hangi yetkiyle görünür)
`apps/admin/src/components/navigation.ts`

```ts
import type { MessageKey, Permission } from '@betoniq/shared';

import type { IconName } from './icons';

export type NavItem = {
  /** Translation key */
  label: MessageKey;
  href: string;
  icon: IconName;
  /** Active only on this exact path (not on sub-pages that have their own item). */
  exact?: boolean;
  /** Shown only to members with at least one of these permissions (omit = everyone). */
  anyOf?: Permission[];
};

export type NavSection = { title: MessageKey; items: NavItem[] };

/**
 * Menu by "who does the work, where": site → laboratory → quality → management.
 * Each member only sees what their role can use (the database still enforces
 * every permission; this only keeps the menu short).
 */
export const NAVIGATION: NavSection[] = [
  {
    title: 'nav.general',
    items: [{ label: 'nav.dashboard', href: '/dashboard', icon: 'dashboard' }],
  },
  {
    title: 'nav.production',
    items: [
      { label: 'nav.deliveries', href: '/dashboard/deliveries', icon: 'plant', anyOf: ['deliveries.write', 'samples.write', 'quality.write'] },
      { label: 'nav.recipes', href: '/dashboard/recipes', icon: 'report', anyOf: ['quality.write', 'deliveries.write', 'lab.approve'] },
      { label: 'nav.customers', href: '/dashboard/customers', icon: 'team', anyOf: ['customers.write', 'projects.write', 'deliveries.write'] },
    ],
  },
  {
    title: 'nav.site',
    items: [
      { label: 'nav.samples', href: '/dashboard/samples', icon: 'sample', anyOf: ['samples.write', 'lab.write', 'lab.approve', 'quality.write'] },
      { label: 'nav.field', href: '/dashboard/field', icon: 'field', anyOf: ['field.write', 'samples.write', 'quality.write'] },
    ],
  },
  {
    title: 'nav.lab',
    items: [
      { label: 'nav.crushing', href: '/dashboard/laboratory', icon: 'lab', anyOf: ['lab.write', 'lab.approve'] },
      { label: 'aggregate.nav.aggregates', href: '/dashboard/aggregate', icon: 'aggregate', exact: true, anyOf: ['aggregate.write', 'lab.approve'] },
      { label: 'aggregate.nav.sieve', href: '/dashboard/aggregate/sieve', icon: 'sieve', anyOf: ['aggregate.write', 'lab.approve'] },
      { label: 'aggregate.nav.mb', href: '/dashboard/aggregate/methylene-blue', icon: 'drop', anyOf: ['aggregate.write', 'lab.approve'] },
    ],
  },
  {
    title: 'nav.qualitySection',
    items: [
      { label: 'nav.conformity', href: '/dashboard/conformity', icon: 'check', anyOf: ['lab.approve', 'quality.write', 'reports.run'] },
      { label: 'nav.strength', href: '/dashboard/strength', icon: 'report', anyOf: ['lab.approve', 'quality.write', 'reports.run', 'lab.write'] },
      { label: 'nav.quality', href: '/dashboard/quality', icon: 'quality', anyOf: ['quality.write'] },
      { label: 'nav.reports', href: '/dashboard/reports', icon: 'report', anyOf: ['reports.run', 'reports.manage', 'lab.approve'] },
      { label: 'nav.ebis', href: '/dashboard/ebis', icon: 'ebis', anyOf: ['ebis.write'] },
    ],
  },
  {
    title: 'nav.management',
    items: [
      { label: 'nav.team', href: '/dashboard/team', icon: 'team' },
      { label: 'nav.plants', href: '/dashboard/plants', icon: 'plant' },
      { label: 'nav.settings', href: '/dashboard/settings', icon: 'settings', anyOf: ['settings.manage', 'company.manage'] },
      { label: 'nav.subscription', href: '/dashboard/subscription', icon: 'card' },
      { label: 'nav.profile', href: '/dashboard/profile', icon: 'user' },
    ],
  },
];

/** Menu for one member: items they may use, empty sections removed. */
export function navigationFor(permissions: readonly string[]): NavSection[] {
  const has = new Set(permissions);
  return NAVIGATION.map((s) => ({ ...s, items: s.items.filter((i) => !i.anyOf || i.anyOf.some((p) => has.has(p))) })).filter(
    (s) => s.items.length > 0,
  );
}
```

### Kenar çubuğu ve sayfa kabuğu (web)
`apps/admin/src/components/dashboard-shell.tsx`

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { useT } from './i18n-provider';
import { Icons } from './icons';
import { useNavPermissions } from './nav-permissions';
import { navigationFor } from './navigation';
import { BrandMark, cx } from './ui';

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const t = useT();
  const permissions = useNavPermissions();
  // Until the member's permissions arrive, only the general items are shown.
  const sections = navigationFor(permissions ?? []).filter((s) => permissions !== null || s.title === 'nav.general');
  return (
    <nav aria-label={t('nav.mainMenu')} className="flex-1 space-y-6 overflow-y-auto px-3 py-6">
      {sections.map((section) => (
        <div key={section.title}>
          <p className="px-3 pb-2 text-xs font-medium text-concrete-400">{t(section.title)}</p>
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const Icon = Icons[item.icon];
              const active =
                item.href === '/dashboard'
                  ? pathname === item.href
                  : item.exact
                    ? pathname === item.href ||
                      (pathname.startsWith(`${item.href}/`) &&
                        !section.items.some((other) => other !== item && pathname.startsWith(other.href)))
                    : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cx(
                      'relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      active ? 'bg-white/[0.07] text-white' : 'text-concrete-300 hover:bg-white/[0.04] hover:text-white',
                    )}
                  >
                    {active ? <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-accent-500 shadow-[0_0_12px_rgb(33_196_196/0.6)]" /> : null}
                    <Icon />
                    {t(item.label)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarFrame({ children }: { children: ReactNode }) {
  return <div className="bg-concrete-texture flex h-full w-64 flex-col border-r border-graphite-800">{children}</div>;
}

/**
 * Desktop-first shell: fixed sidebar on large screens, slide-over drawer on
 * tablets/phones. `topbar` is a server-rendered slot (streams in).
 */
export function DashboardShell({ topbar, children }: { topbar: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const t = useT();

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen shrink-0 lg:block print:hidden">
        <SidebarFrame>
          <div className="flex h-16 items-center px-6">
            <BrandMark inverted />
          </div>
          <SidebarNav />
          <p className="px-6 py-4 text-[11px] text-concrete-500">{t('common.appTagline')}</p>
        </SidebarFrame>
      </aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label={t('nav.menu')}>
          <button
            type="button"
            aria-label={t('nav.closeMenu')}
            className="absolute inset-0 bg-graphite-950/60"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0">
            <SidebarFrame>
              <div className="flex h-16 items-center justify-between px-6">
                <BrandMark inverted />
                <button type="button" aria-label={t('nav.closeMenu')} className="text-concrete-300" onClick={() => setOpen(false)}>
                  <Icons.close />
                </button>
              </div>
              <SidebarNav onNavigate={() => setOpen(false)} />
            </SidebarFrame>
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 print:hidden items-center gap-3 border-b border-concrete-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            aria-label={t('nav.openMenu')}
            className="rounded-md p-2 text-graphite-700 hover:bg-concrete-100 lg:hidden"
            onClick={() => setOpen(true)}
          >
            <Icons.menu />
          </button>
          <div className="min-w-0 flex-1">{topbar}</div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 print:max-w-none print:p-0">{children}</main>
      </div>
    </div>
  );
}
```

### Üst çubuk (web)
`apps/admin/src/components/topbar.tsx`

```tsx
import { companyTypeLabel } from '@betoniq/shared';
import Link from 'next/link';

import { signOutAction } from '@/app/actions/auth';
import { requireActiveCompany, signedAssetUrl } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';

import { Icons } from './icons';
import { LocaleSwitcher } from './locale-switcher';
import { PublishPermissions } from './nav-permissions';
import { Skeleton } from './ui';

/** Reads the session - must be rendered inside <Suspense>. */
export async function Topbar() {
  const [{ user, company, companies, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const name = company.display_name ?? company.company_name;
  const logoUrl = await signedAssetUrl(company.logo_path);

  return (
    <div className="flex items-center justify-between gap-4">
      <PublishPermissions permissions={[...permissions]} />
      <div className="flex min-w-0 items-center gap-3">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL from private storage
          <img src={logoUrl} alt="" className="h-9 w-9 shrink-0 rounded-lg border border-concrete-200 object-contain" />
        ) : null}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-graphite-900">{name}</p>
          <p className="truncate text-xs text-concrete-500">
            {t(`roles.${company.role}`)}
            <span className="hidden sm:inline">, {companyTypeLabel(company.company_type, locale).toLocaleLowerCase(locale === 'tr' ? 'tr-TR' : 'en-US')}</span>
          </p>
        </div>
        {companies.length > 1 ? (
          <Link
            href="/select-company"
            className="press inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-concrete-300 px-2.5 py-1.5 text-xs font-medium text-graphite-700 hover:bg-concrete-100"
          >
            <Icons.swap width={14} height={14} />
            {t('nav.switchCompany')}
          </Link>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <LocaleSwitcher />
        <Link href="/dashboard/profile" className="hidden text-right sm:block">
          <span className="block text-xs text-concrete-500">{t('common.session')}</span>
          <span className="block max-w-48 truncate text-sm font-medium text-graphite-800">{user.email}</span>
        </Link>
        <form action={signOutAction}>
          <button
            type="submit"
            className="press inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-graphite-700 hover:bg-concrete-100"
          >
            <Icons.logout width={18} height={18} />
            <span className="hidden md:inline">{t('common.signOut')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

export function TopbarSkeleton() {
  return (
    <div className="flex items-center justify-between">
      <div className="space-y-1.5">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3 w-32" />
      </div>
      <Skeleton className="h-8 w-24" />
    </div>
  );
}
```

### Mobil alt sekmeler
`apps/mobile/src/app/(app)/(tabs)/_layout.tsx`

```tsx
import { colors } from '@betoniq/shared';
import { NativeTabs } from 'expo-router/native-tabs';

import { useT } from '@/providers/i18n-provider';

export default function TabsLayout() {
  const t = useT();
  return (
    <NativeTabs
      backgroundColor={colors.white}
      indicatorColor={colors.amber100}
      labelStyle={{ selected: { color: colors.graphite900 } }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('mobile.tabDashboard')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="square.grid.2x2" md="dashboard" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="sample">
        <NativeTabs.Trigger.Label>{t('mobile.sampleTab')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="cube.box" md="science" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="lab">
        <NativeTabs.Trigger.Label>{t('mobile.labTab')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="hammer" md="construction" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>{t('mobile.tabProfile')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
```


## 4. Renkler ve yazı tipleri

### Web (Tailwind v4 teması)
`apps/admin/src/app/globals.css` (yalnızca renk ve yazı tipi bölümü)

```css
@theme {
  /* Gece mavisi (chrome, text) */
  --color-graphite-950: #08121d;
  --color-graphite-900: #0d1b2a;
  --color-graphite-800: #13263a;
  --color-graphite-700: #1b3a5c;
  --color-graphite-600: #28507a;
  /* Buz / arduvaz (surfaces, borders, muted text) */
  --color-concrete-500: #5f7487;
  --color-concrete-400: #8aa0b4;
  --color-concrete-300: #c4d2dd;
  --color-concrete-200: #dbe5ec;
  --color-concrete-100: #eef4f8;
  --color-concrete-50: #f5f9fb;
  /* Camgöbeği (interaction) - 600/700 are AA-contrast for text on white */
  --color-accent-700: #0b6266;
  --color-accent-600: #0f7c80;
  --color-accent-500: #21c4c4;
  --color-accent-400: #3fd2d2;
  --color-accent-100: #e1f4f6;
  /* Limon (highlighted data only) */
  --color-lime-400: #c8f04a;
  --color-lime-300: #e1f79a;
  /* Aliases for new code */
  --color-navy-950: #08121d;
  --color-navy-900: #0d1b2a;
  --color-navy-800: #13263a;
  --color-navy-700: #1b3a5c;
  --color-navy-600: #28507a;
  --color-cyan-500: #21c4c4;
  --color-cyan-300: #7fe3e3;

  --font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif;
  --font-display: var(--font-space-grotesk), var(--font-inter), ui-sans-serif, system-ui, sans-serif;
}
```

### Mobil tasarım değerleri (renk, yazı tipi, boşluk)
`packages/shared/src/theme.ts`

```ts
/**
 * BetonIQ design tokens - Yön C "Mühendislik Zekâsı":
 * gece mavisi (navy) chrome, camgöbeği (cyan) interaction, limon (lime) for
 * highlighted data, buz (ice) surfaces. Shared by the Android app
 * (StyleSheet) and the web dashboard (CSS variables in globals.css).
 * Legacy key names (graphite / concrete / amber) are kept so existing
 * screens re-skin automatically; prefer navy / ice / cyan / lime in new code.
 */
export const colors = {
  graphite950: '#08121D',
  graphite900: '#0D1B2A',
  graphite800: '#13263A',
  graphite700: '#1B3A5C',
  graphite600: '#28507A',
  concrete500: '#5F7487',
  concrete400: '#8AA0B4',
  concrete300: '#C4D2DD',
  concrete200: '#DBE5EC',
  concrete100: '#EEF4F8',
  concrete50: '#F5F9FB',
  white: '#FFFFFF',

  // interaction (legacy name "amber"): 600 is AA-contrast text on white
  amber600: '#0F7C80',
  amber500: '#21C4C4',
  amber400: '#3FD2D2',
  amber100: '#E1F4F6',

  // aliases for new code
  navy900: '#0D1B2A',
  navy700: '#1B3A5C',
  cyan500: '#21C4C4',
  cyan600: '#0F7C80',
  lime400: '#C8F04A',

  success600: '#17834F',
  success100: '#E3F6EC',
  danger600: '#C22F2F',
  danger100: '#FDE7E7',
  info600: '#28507A',
  info100: '#E1EBF5',
} as const;

/** Font families loaded in the mobile app (expo-google-fonts). Web uses next/font. */
export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemibold: 'Inter_600SemiBold',
} as const;

export const semantic = {
  background: colors.concrete100,
  surface: colors.white,
  surfaceAlt: colors.concrete50,
  border: colors.concrete200,
  text: colors.graphite900,
  textMuted: colors.concrete500,
  primary: colors.amber500,
  primaryPressed: colors.amber400,
  onPrimary: colors.graphite950,
  chrome: colors.graphite900,
  onChrome: colors.concrete100,
  danger: colors.danger600,
  success: colors.success600,
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 4, md: 6, lg: 10 } as const;
export const fontSize = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 } as const;
```

## 5. İkonlar

### İkon seti (beton alanına özel çizilmiş SVG ikonlar)
`apps/admin/src/components/icons.tsx`

```tsx
/**
 * BetonIQ icon set (24px grid, inline SVG, no icon font).
 * Domain icons are drawn from the concrete trade - cylinder specimen, compression
 * press, aggregate pile, slump cone, batching plant - in a duotone style: a
 * currentColor outline plus a soft fill (the `fill` layer at low opacity).
 */
import type { ReactNode, SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function Base({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      width={20}
      height={20}
      {...props}
    >
      {children}
    </svg>
  );
}

/** Soft duotone fill layer (no stroke). */
function Fill({ d }: { d: string }) {
  return <path d={d} fill="currentColor" fillOpacity={0.2} stroke="none" />;
}

export const Icons = {
  dashboard: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M3 4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z" />
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </Base>
  ),
  /** Cylinder specimen beside a cube specimen. */
  sample: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M4 6.5c0-1.1 1.8-2 4-2s4 .9 4 2V18c0 1.1-1.8 2-4 2s-4-.9-4-2Z" />
      <ellipse cx="8" cy="6.5" rx="4" ry="2" />
      <path d="M4 6.5V18c0 1.1 1.8 2 4 2s4-.9 4-2V6.5" />
      <rect x="14.5" y="13" width="6" height="7" rx="0.8" />
    </Base>
  ),
  /** Compression press: frame, platens and a cube specimen. */
  lab: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M9.5 11.5h5v5h-5Z" />
      <path d="M4 21V5M20 21V5M3 4h18M3 21h18" />
      <path d="M8 8h8M12 4v4" />
      <rect x="9.5" y="11.5" width="5" height="5" rx="0.5" />
      <path d="M8 18.5h8" />
    </Base>
  ),
  /** Aggregate pile. */
  aggregate: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M2.5 20 9 9.5l3 4 2.5-3.5L21.5 20Z" />
      <path d="M2.5 20 9 9.5l3 4 2.5-3.5L21.5 20Z" />
      <circle cx="8" cy="17" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="12.5" cy="17.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="16" cy="16" r="0.9" fill="currentColor" stroke="none" />
    </Base>
  ),
  /** Slump cone with a measuring rod. */
  field: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M8.5 6h5l3 13h-11Z" />
      <path d="M8.5 6h5l3 13h-11Z" />
      <path d="M3.5 19h17M7.5 3.5h7" />
      <path d="M20 4v11M18.5 7h1.5M18.5 10h1.5M18.5 13h1.5" />
    </Base>
  ),
  quality: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M12 3 4 6v6c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V6Z" />
      <path d="M12 3 4 6v6c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V6l-8-3Z" />
      <path d="m9 12 2 2 4-4" />
    </Base>
  ),
  /** Report sheet with a rising strength line. */
  report: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5Z" />
      <path d="M14 3v5h5" />
      <path d="m8.5 17 2.5-3 2 1.5 2.5-3.5" />
    </Base>
  ),
  /** Clipboard with a tick: manual tracking. */
  ebis: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M5 6a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1Z" />
      <rect x="5" y="5" width="14" height="16" rx="1.5" />
      <path d="M9 3.5h6v3H9Z" />
      <path d="m9 14 2 2 4-4.5" />
    </Base>
  ),
  settings: (p: IconProps) => (
    <Base {...p}>
      <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity={0.2} />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </Base>
  ),
  user: (p: IconProps) => (
    <Base {...p}>
      <circle cx="12" cy="8" r="4" fill="currentColor" fillOpacity={0.2} />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </Base>
  ),
  /** Two people wearing hard hats. */
  team: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M5.5 9a3.5 3.5 0 0 1 7 0Z" />
      <path d="M5.5 9a3.5 3.5 0 0 1 7 0ZM4.5 9h9" />
      <path d="M6.5 10.5a2.5 2.5 0 0 0 5 0" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <path d="M15.5 7.5a3 3 0 0 1 4.5 2.6M16.5 13a5.5 5.5 0 0 1 4.5 6" />
    </Base>
  ),
  /** Ready-mix batching plant: silo, mixer tower and conveyor. */
  plant: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M4 4.5a2 2 0 0 1 4 0V13l-2 2.5L4 13Z" />
      <path d="M4 4.5a2 2 0 0 1 4 0V13l-2 2.5L4 13Z" />
      <path d="M6 15.5V21M2.5 21h19" />
      <path d="M13 21V10h6v11M13 14h6" />
      <path d="M8 9.5 13 12" />
    </Base>
  ),
  card: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M2.5 7a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v3h-19Z" />
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M2.5 10h19M6.5 15h4" />
    </Base>
  ),
  menu: (p: IconProps) => (
    <Base {...p}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </Base>
  ),
  close: (p: IconProps) => (
    <Base {...p}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Base>
  ),
  swap: (p: IconProps) => (
    <Base {...p}>
      <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
    </Base>
  ),
  logout: (p: IconProps) => (
    <Base {...p}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </Base>
  ),
  check: (p: IconProps) => (
    <Base {...p}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Base>
  ),
  arrowRight: (p: IconProps) => (
    <Base {...p}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Base>
  ),
  /** Stacked test sieves */
  sieve: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M4 15h16v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
      <path d="M4 5h16v4H4zM4 10h16v4H4zM4 15h16v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
      <path d="M8 7h.01M12 7h.01M16 7h.01M10 12h.01M14 12h.01" strokeWidth={2.2} />
    </Base>
  ),
  /** Dye drop (methylene blue) */
  drop: (p: IconProps) => (
    <Base {...p}>
      <Fill d="M12 3c3.5 4.2 6 7.6 6 10.5a6 6 0 0 1-12 0C6 10.6 8.5 7.2 12 3Z" />
      <path d="M12 3c3.5 4.2 6 7.6 6 10.5a6 6 0 0 1-12 0C6 10.6 8.5 7.2 12 3Z" />
      <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" />
    </Base>
  ),
  plus: (p: IconProps) => (
    <Base {...p}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  ),
} as const;

export type IconName = keyof typeof Icons;
```

## 6. Menü metinleri (Türkçe)

Menü ve bölüm adları `packages/shared/src/i18n/messages/tr.ts` içinde, `nav.*` ve `aggregate.nav.*` anahtarlarında:

```ts
  nav: {
    production: 'Üretim',
    deliveries: 'Sevkiyat',
    recipes: 'Reçeteler',
    customers: 'Müşteriler ve şantiyeler',
    strength: 'Dayanım analizi',
    site: 'Şantiye',
    lab: 'Laboratuvar',
    crushing: 'Kırım takvimi',
    qualitySection: 'Kalite',
    conformity: 'Uygunluk',
    general: 'Genel',
    qualityControl: 'Kalite Kontrol',
    recordsReports: 'Kayıt & Rapor',
    management: 'Yönetim',
    dashboard: 'Panel',
    samples: 'Numuneler',
    laboratory: 'Laboratuvar',
    aggregate: 'Agrega',
    field: 'Saha Kontrol',
    quality: 'Uygunsuzluk (DÖF)',
    reports: 'Raporlar',
    ebis: 'EBİS Takibi',
    team: 'Ekip',
    plants: 'Tesisler',
    settings: 'Şirket Ayarları',
    subscription: 'Abonelik',
    profile: 'Profilim',
    mainMenu: 'Ana menü',
    menu: 'Menü',
    openMenu: 'Menüyü aç',
    closeMenu: 'Menüyü kapat',
    soonHint: 'Bu modül sonraki sürümde eklenecek',
    switchCompany: 'Şirket değiştir',
  },
```
