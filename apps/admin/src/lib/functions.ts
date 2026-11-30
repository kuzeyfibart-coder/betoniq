import 'server-only';

import { localizeError } from '@/lib/i18n';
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
      if (payload?.error) return { data: null, error: await localizeError(payload.error) };
    } catch {
      // not JSON - fall through
    }
  }
  return { data: null, error: await localizeError('İşlem şu anda tamamlanamadı. Lütfen biraz sonra tekrar deneyin.') };
}

/**
 * Turns a PostgREST/RPC error into a user-facing message in the visitor's
 * language. Our database functions raise Turkish messages; localizeError()
 * maps them to the active language.
 */
export async function dbErrorMessage(error: { message: string; code?: string } | null | undefined): Promise<string> {
  if (!error) return localizeError('Beklenmeyen bir hata oluştu.');
  if (/row-level security|permission denied/i.test(error.message)) {
    return localizeError('Bu işlem için yetkiniz yok veya aboneliğiniz salt okunur durumda.');
  }
  if (/duplicate key|already exists/i.test(error.message)) return localizeError('Bu kayıt zaten mevcut.');
  return localizeError(error.message);
}
