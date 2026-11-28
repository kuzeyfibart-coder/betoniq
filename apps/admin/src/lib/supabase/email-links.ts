import 'server-only';

import type { Database } from '@betoniq/shared';
import { createClient } from '@supabase/supabase-js';

import { getPublicEnv } from '@/lib/env';

/**
 * Stateless Supabase client for flows that SEND an e-mail link (sign-up
 * confirmation, password reset).
 *
 * The cookie-based server client uses PKCE: the link then only works in the
 * browser that requested it (the code verifier lives in that browser's
 * cookies). People often open the e-mail elsewhere (Gmail in another
 * browser, the phone), so these requests use the implicit flow instead: the
 * link carries the session in the URL fragment and /auth/callback turns it
 * into the auth cookie in whatever browser opens it.
 * (Once a custom SMTP is configured, the token_hash e-mail templates in
 * supabase/templates/ achieve the same through /auth/confirm.)
 */
export function createEmailLinkClient() {
  const env = getPublicEnv();
  return createClient<Database>(env.url, env.publishableKey, {
    auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
