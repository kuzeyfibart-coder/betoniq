import 'server-only';

import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Calls a Supabase Edge Function with the signed-in user's JWT (supabase-js
 * attaches it automatically). The function re-checks every permission in
 * the database; the web app never holds the service_role key.
 */
export async function invokeFunction<T = unknown>(
  name: string,
  body: Record<string, unknown>,
): Promise<{ data: T | null; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (!error) return { data: data ?? null, error: null };

  // FunctionsHttpError carries the Response in `context`; our functions answer { error: string }.
  const context = (error as { context?: unknown }).context;
  if (context instanceof Response) {
    try {
      const payload = (await context.clone().json()) as { error?: string };
      if (payload?.error) return { data: null, error: payload.error };
    } catch {
      // not JSON - fall through
    }
  }
  return { data: null, error: 'İşlem şu anda tamamlanamadı. Lütfen biraz sonra tekrar deneyin.' };
}

/** Turns a PostgREST/RPC error into a user-facing Turkish message. */
export function dbErrorMessage(error: { message: string; code?: string } | null | undefined): string {
  if (!error) return 'Beklenmeyen bir hata oluştu.';
  if (/row-level security|permission denied/i.test(error.message)) {
    return 'Bu işlem için yetkiniz yok veya aboneliğiniz salt okunur durumda.';
  }
  if (/duplicate key|already exists/i.test(error.message)) return 'Bu kayıt zaten mevcut.';
  // Messages raised by our own database functions are already Turkish.
  return error.message;
}
