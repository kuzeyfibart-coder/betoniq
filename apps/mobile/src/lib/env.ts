import { parsePublicSupabaseEnv, type PublicSupabaseEnv } from '@betoniq/validation';

/**
 * Client configuration. Expo inlines EXPO_PUBLIC_* variables at build time,
 * so they must be referenced literally (no dynamic process.env[name]).
 * Only the publishable/anon key is allowed here - never service_role.
 */
export type AppEnv = PublicSupabaseEnv & { passwordResetUrl: string | null };

export type EnvResult = { ok: true; env: AppEnv } | { ok: false; error: string };

function load(): EnvResult {
  try {
    const supabase = parsePublicSupabaseEnv(
      {
        url: process.env.EXPO_PUBLIC_SUPABASE_URL,
        publishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      },
      { url: 'EXPO_PUBLIC_SUPABASE_URL', publishableKey: 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY' },
    );
    const resetUrl = process.env.EXPO_PUBLIC_PASSWORD_RESET_URL?.trim();
    return { ok: true, env: { ...supabase, passwordResetUrl: resetUrl ? resetUrl : null } };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

export const envResult: EnvResult = load();
