import { tr } from './i18n/messages/tr';
import type { AppRole } from './permissions';

/** Version of the terms/privacy texts users accept at sign-up. Bump when the texts change. */
export const TERMS_VERSION = '2026-11-28';

/** Turkish label maps kept for existing imports; prefer t('plans.<plan>'). */
export const PLAN_LABELS: Record<string, string> = tr.plans;

export const SUBSCRIPTION_STATUS_LABELS: Record<string, string> = tr.subscriptionStatus;

export const MEMBER_STATUS_LABELS: Record<string, string> = tr.memberStatus;

/** Roles a company admin may invite in Milestone 02 (customer portal comes later). */
export const INVITABLE_ROLES: readonly AppRole[] = [
  'company_admin',
  'quality_manager',
  'laboratory_technician',
  'field_operator',
  'production_operator',
  'independent_lab_user',
];

/** Whole days left until `until` (0 when passed). */
export function daysLeft(until: string | null | undefined, now: Date = new Date()): number {
  if (!until) return 0;
  const ms = new Date(until).getTime() - now.getTime();
  return ms > 0 ? Math.ceil(ms / 86_400_000) : 0;
}
