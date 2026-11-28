// Shared helpers for BetonIQ Edge Functions (Deno).
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export function fail(message: string, status = 400): Response {
  return json({ error: message }, status);
}

function env(name: string, ...fallbacks: string[]): string {
  for (const n of [name, ...fallbacks]) {
    const v = Deno.env.get(n);
    if (v) return v;
  }
  throw new Error(`Missing environment variable ${name}`);
}

/**
 * Builds two clients:
 *  - `user`: acts AS the caller (their JWT) -> every query is subject to RLS.
 *  - `admin`: service role, used ONLY for Auth admin operations that have no
 *    RLS equivalent (inviting / deleting an auth user). The key exists only
 *    in the Edge Function environment and never reaches a client.
 */
export async function authenticate(
  req: Request,
): Promise<{ user: User; userClient: SupabaseClient; adminClient: SupabaseClient } | Response> {
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return fail('Oturum bulunamadı.', 401);

  const url = env('SUPABASE_URL');
  const anonKey = env('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY');

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // getUser() validates the token with Supabase Auth (works with any JWT signing key).
  const { data, error } = await userClient.auth.getUser(authorization.slice('Bearer '.length));
  if (error || !data.user) return fail('Oturumunuzun süresi dolmuş. Lütfen yeniden giriş yapın.', 401);

  const adminClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return { user: data.user, userClient, adminClient };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
