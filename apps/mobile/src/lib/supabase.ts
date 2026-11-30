import 'react-native-url-polyfill/auto';

import type { Database } from '@betoniq/shared';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { envResult } from './env';
import { authStorage } from './secure-storage';

export type BetonSupabase = SupabaseClient<Database>;

function create(): BetonSupabase | null {
  if (!envResult.ok) return null;
  const client = createClient<Database>(envResult.env.url, envResult.env.publishableKey, {
    auth: {
      storage: authStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
    global: { headers: { 'x-client-info': `betoniq-mobile/${Platform.OS}` } },
  });

  // Refresh tokens only while the app is in the foreground (Supabase RN guidance).
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    });
  }
  return client;
}

/** null when the environment is not configured (a config screen is shown instead). */
export const supabase: BetonSupabase | null = create();

export function requireSupabase(): BetonSupabase {
  if (!supabase) throw new Error('Supabase is not configured (missing EXPO_PUBLIC_SUPABASE_* env).');
  return supabase;
}
