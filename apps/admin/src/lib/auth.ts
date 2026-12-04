import 'server-only';

import type { MyCompany, MyInvitation, MySubscription, Permission } from '@betoniq/shared';
import { uuidSchema } from '@betoniq/validation';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Data Access Layer. Every server component / action resolves the user and
 * company through these helpers. They only decide navigation - data access
 * itself is still enforced by RLS in the database.
 */

export const ACTIVE_COMPANY_COOKIE = 'betoniq_company';

export type CurrentUser = { id: string; email: string | null };

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createSupabaseServerClient();
  // getUser() validates the token with Supabase Auth (authoritative).
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}

export const getMyCompanies = cache(async (): Promise<MyCompany[]> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('my_companies');
  if (error) throw new Error(`Could not load companies: ${error.message}`);
  return data ?? [];
});

export const getMyInvitations = cache(async (): Promise<MyInvitation[]> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('my_invitations');
  if (error) throw new Error(`Could not load invitations: ${error.message}`);
  return data ?? [];
});

export type ActiveContext = {
  user: CurrentUser;
  company: MyCompany;
  companies: MyCompany[];
  permissions: ReadonlySet<Permission>;
  /** null only if the subscription row is missing (should not happen). */
  subscription: MySubscription | null;
};

/**
 * Resolves the active company from the cookie and verifies (through RLS) that
 * the user still has an active membership. Falls back to the only company,
 * otherwise sends the user to the company selection page.
 */
export const requireActiveCompany = cache(async (): Promise<ActiveContext> => {
  const cookieValue = (await cookies()).get(ACTIVE_COMPANY_COOKIE)?.value;
  const parsedId = uuidSchema.safeParse(cookieValue);
  const supabase = await createSupabaseServerClient();

  // One network round trip instead of four in a row: the user check, the company list and (when the
  // cookie names a company) its permissions and subscription are all requested at once. Nothing here
  // is trusted before the checks below pass, and RLS still decides what each call may return.
  const guess = parsedId.success ? parsedId.data : null;
  const [user, companies, guessedPerms, guessedSubs] = await Promise.all([
    getCurrentUser(),
    getMyCompanies(),
    guess ? supabase.rpc('my_permissions', { p_company_id: guess }) : null,
    guess ? supabase.rpc('my_subscription', { p_company_id: guess }) : null,
  ]);
  if (!user) redirect('/login');
  if (companies.length === 0) redirect('/select-company');

  const company =
    (guess ? companies.find((c) => c.company_id === guess) : undefined) ?? (companies.length === 1 ? companies[0] : undefined);
  if (!company) redirect('/select-company');

  const reuse = guessedPerms && guessedSubs && company.company_id === guess;
  const [{ data: perms, error }, { data: subs, error: subError }] = reuse
    ? [guessedPerms, guessedSubs]
    : await Promise.all([
        supabase.rpc('my_permissions', { p_company_id: company.company_id }),
        supabase.rpc('my_subscription', { p_company_id: company.company_id }),
      ]);
  if (error) throw new Error(`Could not load permissions: ${error.message}`);
  if (subError) throw new Error(`Could not load subscription: ${subError.message}`);

  return {
    user,
    company,
    companies,
    permissions: new Set((perms ?? []) as Permission[]),
    subscription: subs?.[0] ?? null,
  };
});

/** Short-lived signed URL for a private company asset (logo). */
export async function signedAssetUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage.from('company-assets').createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}

/** Only allow same-origin relative redirects (prevents open redirects). */
export function safeNextPath(value: unknown, fallback = '/dashboard'): string {
  if (typeof value !== 'string') return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  return value;
}
