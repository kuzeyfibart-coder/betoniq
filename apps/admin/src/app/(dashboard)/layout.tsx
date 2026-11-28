import { Suspense, type ReactNode } from 'react';

import { DashboardShell } from '@/components/dashboard-shell';
import { SubscriptionBanner } from '@/components/subscription-banner';
import { Topbar, TopbarSkeleton } from '@/components/topbar';

/** The shell is static; session-dependent parts stream in behind Suspense. */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardShell
      topbar={
        <Suspense fallback={<TopbarSkeleton />}>
          <Topbar />
        </Suspense>
      }
    >
      <Suspense fallback={null}>
        <SubscriptionBanner />
      </Suspense>
      {children}
    </DashboardShell>
  );
}
