'use client';

import Image from 'next/image';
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
          <p className="px-3 pb-2 text-xs font-medium text-ink-muted">{t(section.title)}</p>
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
                    {active ? <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-accent-500 shadow-[0_0_12px_rgb(6_188_179/0.6)]" /> : null}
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

/** Photo card under the menu (hidden on short screens so the menu never gets squeezed). */
function SidebarPhoto() {
  const t = useT();
  return (
    <div className="relative mx-3 mb-3 hidden h-36 shrink-0 overflow-hidden rounded-xl ring-1 ring-line [@media(min-height:760px)]:block">
      <Image src="/img/kupler.jpg" alt="" fill sizes="256px" className="object-cover object-[62%_58%]" />
      <div className="absolute inset-0 bg-graphite-900 mix-blend-color" />
      <div className="absolute inset-0 bg-linear-to-t from-graphite-950 via-graphite-950/35 to-transparent" />
      <p className="absolute inset-x-3 bottom-2.5 text-xs font-medium text-ink">{t('common.appTagline')}</p>
    </div>
  );
}

function SidebarFrame({ children }: { children: ReactNode }) {
  return (
    <div className="bg-concrete-texture flex h-full w-64 flex-col border-r border-graphite-800">
      {children}
      <SidebarPhoto />
    </div>
  );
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
        <header className="sticky top-0 z-30 flex h-16 print:hidden items-center gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            aria-label={t('nav.openMenu')}
            className="rounded-md p-2 text-ink-soft hover:bg-surface-hover lg:hidden"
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
