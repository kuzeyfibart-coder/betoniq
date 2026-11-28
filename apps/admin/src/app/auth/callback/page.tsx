'use client';

import { useEffect, useState } from 'react';

import { Alert, BrandMark } from '@/components/ui';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';

function safeNext(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/dashboard';
}

/**
 * Landing page for auth e-mail links whose tokens arrive in the URL
 * fragment (#access_token=...), which the server cannot read - e.g. the
 * default Supabase invite e-mail. Query-string links (code / token_hash)
 * are forwarded to the server route /auth/confirm.
 */
export default function AuthCallbackPage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    /** Returns an error message, or null when a redirect has been started. */
    async function run(): Promise<string | null> {
      const query = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const next = safeNext(query.get('next'));

      if (hash.get('error') || hash.get('error_description')) {
        return 'Bağlantı geçersiz veya süresi dolmuş (bağlantılar tek kullanımlıktır). Lütfen yeni bir bağlantı isteyin.';
      }
      if (query.get('code') || query.get('token_hash')) {
        window.location.replace(`/auth/confirm${window.location.search}`);
        return null;
      }
      const accessToken = hash.get('access_token');
      const refreshToken = hash.get('refresh_token');
      if (!accessToken || !refreshToken) return 'Bağlantı eksik veya hatalı. E-postadaki bağlantıyı yeniden açın.';

      const { error: sessionError } = await createSupabaseBrowserClient().auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (sessionError) return 'Oturum açılamadı. Bağlantının süresi dolmuş olabilir.';
      // Drop the tokens from the address bar/history, then continue on the server.
      window.history.replaceState(null, '', window.location.pathname);
      window.location.replace(next);
      return null;
    }
    void run().then((message) => {
      if (message) setError(message);
    });
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-6">
        <BrandMark />
        {error ? (
          <Alert tone="error">{error}</Alert>
        ) : (
          <p className="text-sm text-concrete-500" role="status">
            Oturumunuz hazırlanıyor…
          </p>
        )}
      </div>
    </main>
  );
}
