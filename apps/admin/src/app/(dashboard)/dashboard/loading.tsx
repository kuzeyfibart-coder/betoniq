import { PageSkeleton } from '@/components/ui';

/** Route-level fallback: appears immediately on navigation, before the page's own data is ready. */
export default function DashboardLoading() {
  return <PageSkeleton />;
}
