import { companyTypeLabel } from '@betoniq/shared';
import Link from 'next/link';

import { signOutAction } from '@/app/actions/auth';
import { requireActiveCompany, signedAssetUrl } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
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
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle();
  const fullName = profile?.full_name?.trim() || null;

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
          <span className="block max-w-48 truncate text-xs text-concrete-500">{fullName ? user.email : t('common.session')}</span>
          <span className="block max-w-48 truncate text-sm font-medium text-graphite-800">{fullName ?? user.email}</span>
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
