import 'server-only';

import type { Database } from '@betoniq/shared';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { connection } from 'next/server';

import { getPublicEnv } from '@/lib/env';

/**
 * Per-request Supabase client bound to the user's auth cookies.
 * Uses ONLY the publishable key - every query runs under the user's JWT and
 * is therefore subject to Row Level Security. There is no service_role usage
 * anywhere in the web app.
 */
export async function createSupabaseServerClient() {
  // Auth work (token expiry checks use Date.now()) must run per request, never
  // during (runtime) prerendering - otherwise Cache Components reports
  // "blocking-prerender-current-time".
  await connection();
  const cookieStore = await cookies();
  const env = getPublicEnv();
  return createServerClient<Database>(env.url, env.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component (read-only cookies). The proxy refreshes sessions.
        }
      },
    },
  });
}
