import { daysLeft } from '@betoniq/shared';
import Link from 'next/link';

import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';

/** Trial countdown / read-only notice. Reads the session - render inside <Suspense>. */
export async function SubscriptionBanner() {
  const [{ subscription, company }, t] = await Promise.all([requireActiveCompany(), getT()]);
  if (!subscription) return null;
  const isAdmin = company.role === 'company_admin';

  if (!subscription.writable) {
    return (
      <div role="alert" className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <strong>{t('banner.readOnlyTitle')}</strong> {t('banner.readOnlyText')}{' '}
        {isAdmin ? (
          <Link href="/dashboard/subscription" className="font-semibold underline">
            {t('banner.subscriptionLink')}
          </Link>
        ) : (
          t('banner.contactAdmin')
        )}
      </div>
    );
  }

  if (subscription.status === 'trialing') {
    const days = daysLeft(subscription.trial_ends_at);
    if (days > 7) return null;
    return (
      <div role="status" className="mb-6 rounded-md border border-accent-400/50 bg-accent-100 px-4 py-3 text-sm text-graphite-800">
        <strong>{t('banner.trialEndsIn', { days })}</strong>{' '}
        {isAdmin ? (
          <Link href="/dashboard/subscription" className="font-semibold underline">
            {t('banner.subscriptionOptions')}
          </Link>
        ) : null}
      </div>
    );
  }
  return null;
}
