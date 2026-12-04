import type { MyCompany, MyInvitation, MySubscription, Permission } from '@betoniq/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { seedDemoData } from '@/lib/demo-data';
import { isNetworkError, readCache, writeCache } from '@/lib/offline-queue';
import { requireSupabase } from '@/lib/supabase';
import { useAuth } from './auth-provider';

type CompanyState = {
  companies: MyCompany[];
  activeCompany: MyCompany | null;
  /** UI hints only - the database enforces permissions through RLS */
  permissions: ReadonlySet<Permission>;
  /** Subscription of the active company (null when none selected). */
  subscription: MySubscription | null;
  /** Pending invitations of the signed-in user. */
  invitations: MyInvitation[];
  loading: boolean;
  error: string | null;
  selectCompany: (companyId: string) => Promise<void>;
  clearCompany: () => void;
  refresh: () => Promise<void>;
  acceptInvitation: (membershipId: string) => Promise<void>;
  declineInvitation: (membershipId: string) => Promise<void>;
  /** Creates a company (trial starts) and selects it. Throws with a Turkish message. */
  createCompany: (input: { name: string; company_type: string; plant_name: string; plant_code: string }) => Promise<void>;
  /** Opens the sample company, fills it with demo records and selects it. */
  createDemo: (onProgress?: (done: number, total: number) => void) => Promise<void>;
  /** Archives the active demo company and returns to the company list. */
  closeDemo: (reason: string) => Promise<void>;
};

/** Everything loaded for one signed-in user. Keyed by userId so a user switch never shows stale data. */
type Loaded = {
  userId: string;
  companies: MyCompany[];
  activeId: string | null;
  permissions: Permission[];
  subscription: MySubscription | null;
  invitations: MyInvitation[];
};

type CompanyScoped = { permissions: Permission[]; subscription: MySubscription | null };

async function fetchCompanyScoped(companyId: string): Promise<CompanyScoped> {
  const supabase = requireSupabase();
  const [{ data: perms, error }, { data: subs, error: subError }] = await Promise.all([
    supabase.rpc('my_permissions', { p_company_id: companyId }),
    supabase.rpc('my_subscription', { p_company_id: companyId }),
  ]);
  if (error) throw error;
  if (subError) throw subError;
  return { permissions: (perms ?? []) as Permission[], subscription: subs?.[0] ?? null };
}

/**
 * Loads the user's companies. The last successful result is kept on the phone, so the app
 * still opens (with the same company and permissions) when it is started without signal.
 */
async function fetchCompanies(userId: string): Promise<Loaded> {
  const cacheName = `companies-${userId}.json`;
  try {
    const fresh = await fetchCompaniesOnline(userId);
    void writeCache(cacheName, fresh);
    return fresh;
  } catch (e) {
    if (isNetworkError(e as { message?: string; code?: string })) {
      const cached = await readCache<Loaded>(cacheName);
      if (cached && cached.userId === userId) return cached;
    }
    throw e;
  }
}

async function fetchCompaniesOnline(userId: string): Promise<Loaded> {
  const supabase = requireSupabase();
  const [{ data: list, error: listError }, { data: profile, error: profileError }, { data: invitations, error: invError }] =
    await Promise.all([
      supabase.rpc('my_companies'),
      supabase.from('profiles').select('last_company_id').eq('id', userId).maybeSingle(),
      supabase.rpc('my_invitations'),
    ]);
  if (listError) throw listError;
  if (profileError) throw profileError;
  if (invError) throw invError;
  const companies = list ?? [];

  // Auto-select: last used company, or the only one.
  const preferred =
    companies.find((c) => c.company_id === profile?.last_company_id) ?? (companies.length === 1 ? companies[0] : undefined);
  const scoped = preferred ? await fetchCompanyScoped(preferred.company_id) : { permissions: [], subscription: null };
  return { userId, companies, activeId: preferred?.company_id ?? null, ...scoped, invitations: invitations ?? [] };
}

const CompanyContext = createContext<CompanyState | null>(null);

export function CompanyProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<{ userId: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchCompanies(userId).then(
      (result) => {
        if (cancelled) return;
        setLoaded(result);
        setError(null);
      },
      (e: Error) => {
        if (!cancelled) setError({ userId, message: e.message });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const current = loaded && loaded.userId === userId ? loaded : null;
  const currentError = error && error.userId === userId ? error.message : null;
  const loading = busy || (userId !== null && current === null && currentError === null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    setBusy(true);
    try {
      setLoaded(await fetchCompanies(userId));
      setError(null);
    } catch (e) {
      setError({ userId, message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }, [userId]);

  const selectCompany = useCallback(
    async (companyId: string) => {
      if (!userId) return;
      try {
        // Remember the choice server-side (a DB trigger verifies the membership).
        const { error: updateError } = await requireSupabase()
          .from('profiles')
          .update({ last_company_id: companyId })
          .eq('id', userId);
        if (updateError) throw updateError;
        const scoped = await fetchCompanyScoped(companyId);
        setLoaded((prev) => (prev && prev.userId === userId ? { ...prev, activeId: companyId, ...scoped } : prev));
        setError(null);
      } catch (e) {
        setError({ userId, message: (e as Error).message });
      }
    },
    [userId],
  );

  const clearCompany = useCallback(() => {
    setLoaded((prev) => (prev ? { ...prev, activeId: null, permissions: [], subscription: null } : prev));
  }, []);

  /** Reload everything, then select the given company. */
  const reloadAndSelect = useCallback(
    async (companyId: string) => {
      if (!userId) return;
      const fresh = await fetchCompanies(userId);
      setLoaded(fresh);
      await selectCompany(companyId);
    },
    [userId, selectCompany],
  );

  const acceptInvitation = useCallback(
    async (membershipId: string) => {
      const { data: companyId, error: rpcError } = await requireSupabase().rpc('accept_invitation', { p_membership_id: membershipId });
      if (rpcError || !companyId) throw new Error(rpcError ? rpcError.message : 'Davet kabul edilemedi.');
      await reloadAndSelect(companyId);
    },
    [reloadAndSelect],
  );

  const declineInvitation = useCallback(
    async (membershipId: string) => {
      const { error: rpcError } = await requireSupabase().rpc('decline_invitation', { p_membership_id: membershipId });
      if (rpcError) throw new Error(rpcError.message);
      await refresh();
    },
    [refresh],
  );

  const createCompany = useCallback<CompanyState['createCompany']>(
    async (input) => {
      const { data: companyId, error: rpcError } = await requireSupabase().rpc('create_company', {
        p_name: input.name,
        p_company_type: input.company_type,
        p_plant_name: input.plant_name,
        p_plant_code: input.plant_code,
      });
      if (rpcError || !companyId) throw new Error(rpcError ? rpcError.message : 'Şirket oluşturulamadı.');
      await reloadAndSelect(companyId);
    },
    [reloadAndSelect],
  );

  const createDemo = useCallback<CompanyState['createDemo']>(
    async (onProgress) => {
      const { data: companyId, error: rpcError } = await requireSupabase().rpc('create_demo_company');
      if (rpcError || !companyId) throw new Error(rpcError ? rpcError.message : 'Örnek şirket oluşturulamadı.');
      await seedDemoData(companyId, onProgress);
      await reloadAndSelect(companyId);
    },
    [reloadAndSelect],
  );

  const closeDemo = useCallback<CompanyState['closeDemo']>(
    async (reason) => {
      const id = current?.activeId;
      if (!id) return;
      const { error: rpcError } = await requireSupabase().rpc('close_company', { p_company_id: id, p_reason: reason });
      if (rpcError) throw new Error(rpcError.message);
      await refresh();
      clearCompany();
    },
    [current?.activeId, refresh, clearCompany],
  );

  const value = useMemo<CompanyState>(() => {
    const companies = current?.companies ?? [];
    return {
      companies,
      activeCompany: companies.find((c) => c.company_id === current?.activeId) ?? null,
      permissions: new Set(current?.permissions ?? []),
      subscription: current?.subscription ?? null,
      invitations: current?.invitations ?? [],
      loading,
      error: currentError,
      selectCompany,
      clearCompany,
      refresh,
      acceptInvitation,
      declineInvitation,
      createCompany,
      createDemo,
      closeDemo,
    };
  }, [current, loading, currentError, selectCompany, clearCompany, refresh, acceptInvitation, declineInvitation, createCompany, createDemo, closeDemo]);

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompany(): CompanyState {
  const ctx = useContext(CompanyContext);
  if (!ctx) throw new Error('useCompany must be used inside CompanyProvider');
  return ctx;
}
