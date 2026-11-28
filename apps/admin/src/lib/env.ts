import { parsePublicSupabaseEnv, type PublicSupabaseEnv } from '@betoniq/validation';

/**
 * Public Supabase configuration for the web dashboard. Validated lazily so a
 * missing variable fails the first request with a clear message (and never
 * lets a service_role key slip into the client bundle).
 * NEXT_PUBLIC_* values are inlined at build time - reference them literally.
 */
let cached: PublicSupabaseEnv | null = null;

export function getPublicEnv(): PublicSupabaseEnv {
  if (!cached) {
    cached = parsePublicSupabaseEnv(
      {
        url: process.env.NEXT_PUBLIC_SUPABASE_URL,
        publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      },
      { url: 'NEXT_PUBLIC_SUPABASE_URL', publishableKey: 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY' },
    );
  }
  return cached;
}

/** Absolute base URL used in auth e-mails (password reset). */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}
