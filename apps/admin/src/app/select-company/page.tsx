import { companyTypeLabel, formatDate } from '@betoniq/shared';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import Link from 'next/link';
import { redirect } from 'next/navigation';

import { signOutAction } from '@/app/actions/auth';
import { selectCompanyAction } from '@/app/actions/company';
import { acceptInvitationAction, declineInvitationAction } from '@/app/actions/onboarding';
import { SubmitButton } from '@/components/submit-button';
import { MixerArt } from '@/components/illustrations';
import { SplitShell } from '@/components/split-shell';
import { Alert, Avatar, Card, Skeleton } from '@/components/ui';
import { getMyCompanies, getMyInvitations, requireUser } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('selectCompany.metaTitle') };
}

async function Invitations() {
  const [invitations, t, locale] = await Promise.all([getMyInvitations(), getT(), getLocale()]);
  if (invitations.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-graphite-900">{t('selectCompany.pendingTitle')}</h2>
      {invitations.map((inv) => (
        <Card key={inv.membership_id} className="p-4">
          <p className="font-semibold text-graphite-900">{inv.company_name}</p>
          <p className="mt-0.5 text-sm text-concrete-500">
            {inv.invited_by
              ? t('selectCompany.invitedAsBy', { role: t(`roles.${inv.role}`), by: inv.invited_by })
              : t('selectCompany.invitedAs', { role: t(`roles.${inv.role}`) })}
          </p>
          {inv.expires_at ? (
            <p className="text-xs text-concrete-400">{t('selectCompany.lastDay', { date: formatDate(locale, inv.expires_at) })}</p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <form action={acceptInvitationAction}>
              <input type="hidden" name="membershipId" value={inv.membership_id} />
              <SubmitButton pendingLabel={t('selectCompany.joining')}>{t('selectCompany.accept')}</SubmitButton>
            </form>
            <form action={declineInvitationAction}>
              <input type="hidden" name="membershipId" value={inv.membership_id} />
              <SubmitButton variant="ghost" pendingLabel="…">
                {t('selectCompany.decline')}
              </SubmitButton>
            </form>
          </div>
        </Card>
      ))}
    </section>
  );
}

async function CompanyList() {
  const user = await requireUser();
  const [companies, invitations, t, locale] = await Promise.all([getMyCompanies(), getMyInvitations(), getT(), getLocale()]);

  if (companies.length === 0) {
    // A brand-new self-service user goes straight to the set-up wizard.
    if (invitations.length === 0) redirect('/onboarding');
    return (
      <Card>
        <div className="mb-4 h-24 w-40">
          <MixerArt />
        </div>
        <h2 className="text-base font-semibold text-graphite-900">{t('selectCompany.noCompanyTitle')}</h2>
        <p className="mt-2 text-sm text-concrete-500">
          {t('selectCompany.noCompanyText', { email: user.email ?? '' })}{' '}
          <Link href="/onboarding" className="font-medium text-accent-600 hover:underline">
            {t('selectCompany.createOwn')}
          </Link>
          .
        </p>
      </Card>
    );
  }

  return (
    <ul className="space-y-3">
      {companies.map((c) => (
        <li key={c.company_id}>
          <form action={selectCompanyAction}>
            <input type="hidden" name="companyId" value={c.company_id} />
            <button
              type="submit"
              className="lift group flex w-full items-center gap-4 rounded-2xl border border-concrete-200 bg-white p-4 text-left hover:border-accent-500"
            >
              <Avatar name={c.display_name ?? c.company_name} size={48} />
              <span className="flex-1">
                <span className="block font-semibold text-graphite-900">{c.display_name ?? c.company_name}</span>
                <span className="block text-sm text-concrete-500">{t(`roles.${c.role}`)}</span>
                <span className="block text-xs text-concrete-400">{companyTypeLabel(c.company_type, locale)}</span>
              </span>
              <span className="px-2 text-2xl text-concrete-400 transition-transform group-hover:translate-x-0.5 group-hover:text-accent-600" aria-hidden="true">
                ›
              </span>
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}

async function InviteNotice({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const { invite } = await searchParams;
  if (invite !== 'expired') return null;
  const t = await getT();
  return <Alert tone="error">{t('selectCompany.inviteExpired')}</Alert>;
}

export default async function SelectCompanyPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const t = await getT();
  return (
    <SplitShell image="/img/kupler.jpg" imagePosition="object-[70%_60%]" quote={t('selectCompany.quote')}>
        <div>
          <h1 className="text-3xl font-bold text-graphite-900">{t('selectCompany.title')}</h1>
          <p className="mt-1 text-sm text-concrete-500">{t('selectCompany.intro')}</p>
        </div>
        <Suspense fallback={null}>
          <InviteNotice searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={null}>
          <Invitations />
        </Suspense>
        <Suspense
          fallback={
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          }
        >
          <CompanyList />
        </Suspense>
        <form action={signOutAction}>
          <button type="submit" className="text-sm font-medium text-concrete-500 hover:text-graphite-900">
            {t('common.signInOther')}
          </button>
        </form>
    </SplitShell>
  );
}
