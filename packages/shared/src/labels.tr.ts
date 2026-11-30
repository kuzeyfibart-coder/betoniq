import { createTranslator, type Locale } from './i18n';
import { tr } from './i18n/messages/tr';
import type { AppRole, Permission } from './permissions';

/**
 * Turkish label maps kept for existing imports. The source of truth is the
 * translation dictionary (src/i18n); new code should use `t('roles.<role>')`.
 */
export const ROLE_LABELS: Readonly<Record<AppRole, string>> = tr.roles;
export const PERMISSION_LABELS: Readonly<Record<Permission, string>> = tr.permissions;

export const COMPANY_TYPES = ['ready_mix_plant', 'independent_lab'] as const;
export type CompanyType = (typeof COMPANY_TYPES)[number];

export const COMPANY_TYPE_LABELS: Readonly<Record<CompanyType, string>> = tr.companyTypes;

/** Label for a company_type value coming from the database (typed as text). */
export function companyTypeLabel(type: string, locale: Locale = 'tr'): string {
  return (COMPANY_TYPES as readonly string[]).includes(type) ? createTranslator(locale)(`companyTypes.${type as CompanyType}`) : type;
}

/** Maps Supabase Auth / PostgREST error messages to user messages in the given language. */
export function translateAuthError(message: string | undefined | null, locale: Locale = 'tr'): string {
  const t = createTranslator(locale);
  if (!message) return t('authErrors.unexpected');
  const m = message.toLowerCase();
  if (m.includes('captcha')) return t('authErrors.captcha');
  if (m.includes('invalid login credentials')) return t('authErrors.invalidCredentials');
  if (m.includes('email not confirmed')) return t('authErrors.emailNotConfirmed');
  if (m.includes('rate limit') || m.includes('too many')) return t('authErrors.rateLimit');
  if (m.includes('network') || m.includes('fetch')) return t('authErrors.network');
  if (m.includes('password should be') || m.includes('weak password')) return t('authErrors.weakPassword');
  if (m.includes('same password') || m.includes('different from the old')) return t('authErrors.samePassword');
  if (m.includes('row-level security') || m.includes('permission denied')) return t('authErrors.forbidden');
  if (m.includes('jwt') || m.includes('session')) return t('authErrors.sessionExpired');
  return t('authErrors.failed');
}
