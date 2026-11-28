'use client';

import type { Database } from '@betoniq/shared';
import { createBrowserClient } from '@supabase/ssr';

import { getPublicEnv } from '@/lib/env';

/**
 * Browser Supabase client. Used ONLY to turn tokens that Supabase Auth puts
 * in the URL fragment (default invite e-mail) into the shared auth cookie.
 * All data access stays on the server.
 */
export function createSupabaseBrowserClient() {
  const env = getPublicEnv();
  return createBrowserClient<Database>(env.url, env.publishableKey);
}
