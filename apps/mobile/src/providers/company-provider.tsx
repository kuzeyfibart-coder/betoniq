import type { MyCompany, Permission } from '@betoniq/shared';
import { translateAuthError } from '@betoniq/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { requireSupabase } from '@/lib/supabase';
import { useAuth } from './auth-provider';

type CompanyState = {
  companies: MyCompany[];
  activeCompany: MyCompany | null;
  /** UI hints only - the database enforces permissions through RLS */
  permissions: ReadonlySet<Permission>;
  loading: boolean;
  error: string | null;
  selectCompany: (companyId: string) => Promise<void>;
  clearCompany: () => void;
  refresh: () => Promise<void>;
};

/** Everything loaded for one signed-in user. Keyed by userId so a user switch never shows stale data. */
type Loaded = {
  userId: string;
  companies: MyCompany[];
  activeId: string | null;
  permissions: Permission[];
};

async function fetchPermissions(companyId: string): Promise<Permission[]> {
  const { data, error } = await requireSupabase().rpc('my_permissions', { p_company_id: companyId });
  if (error) throw error;
  return (data ?? []) as Permission[];
}

async function fetchCompanies(userId: string): Promise<Loaded> {
  const supabase = requireSupabase();
  const [{ data: list, error: listError }, { data: profile, error: profileError }] = await Promise.all([
    supabase.rpc('my_companies'),
    supabase.from('profiles').select('last_company_id').eq('id', userId).maybeSingle(),
  ]);
  if (listError) throw listError;
  if (profileError) throw profileError;
  const companies = list ?? [];

  // Auto-select: last used company, or the only one.
  const preferred =
    companies.find((c) => c.company_id === profile?.last_company_id) ?? (companies.length === 1 ? companies[0] : undefined);
  const permissions = preferred ? await fetchPermissions(preferred.company_id) : [];
  return { userId, companies, activeId: preferred?.company_id ?? null, permissions };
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
        if (!cancelled) setError({ userId, message: translateAuthError(e.message) });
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
      setError({ userId, message: translateAuthError((e as Error).message) });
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
        const permissions = await fetchPermissions(companyId);
        setLoaded((prev) => (prev && prev.userId === userId ? { ...prev, activeId: companyId, permissions } : prev));
        setError(null);
      } catch (e) {
        setError({ userId, message: translateAuthError((e as Error).message) });
      }
    },
    [userId],
  );

  const clearCompany = useCallback(() => {
    setLoaded((prev) => (prev ? { ...prev, activeId: null, permissions: [] } : prev));
  }, []);

  const value = useMemo<CompanyState>(() => {
    const companies = current?.companies ?? [];
    return {
      companies,
      activeCompany: companies.find((c) => c.company_id === current?.activeId) ?? null,
      permissions: new Set(current?.permissions ?? []),
      loading,
      error: currentError,
      selectCompany,
      clearCompany,
      refresh,
    };
  }, [current, loading, currentError, selectCompany, clearCompany, refresh]);

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompany(): CompanyState {
  const ctx = useContext(CompanyContext);
  if (!ctx) throw new Error('useCompany must be used inside CompanyProvider');
  return ctx;
}
