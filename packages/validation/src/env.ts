import { z } from 'zod';

/**
 * Public (client-side) Supabase configuration.
 * Only the publishable key (sb_publishable_...) or the legacy anon JWT may
 * ever reach a mobile/web client. Secret keys are rejected loudly.
 */

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    // atob exists in browsers, Node >= 16 and Hermes (React Native)
    const atob = (globalThis as { atob?: (data: string) => string }).atob;
    if (!atob) return null;
    const json = atob(padded);
    const parsed: unknown = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** True for keys that must never be shipped to a client. */
export function isSecretSupabaseKey(key: string): boolean {
  const k = key.trim();
  if (k.startsWith('sb_secret_')) return true;
  const payload = decodeJwtPayload(k);
  return payload?.role === 'service_role';
}

export const publicSupabaseEnvSchema = z.object({
  url: z
    .url({ protocol: /^https?$/, error: 'Supabase URL geçerli bir http(s) adresi olmalıdır.' })
    .transform((u) => u.replace(/\/+$/, '')),
  publishableKey: z
    .string({ error: 'Supabase publishable (anon) anahtarı tanımlı değil.' })
    .trim()
    .min(20, { error: 'Supabase publishable (anon) anahtarı geçersiz görünüyor.' })
    .refine((k) => !isSecretSupabaseKey(k), {
      error:
        'GÜVENLİK: İstemci ortamında service_role / secret anahtar tespit edildi. Bu anahtar asla mobil veya web istemcisine konulmamalıdır.',
    }),
});

export type PublicSupabaseEnv = z.infer<typeof publicSupabaseEnvSchema>;

/**
 * Validates client env and throws a single readable error naming the
 * variables to fix. `names` maps fields to the platform-specific env names.
 */
export function parsePublicSupabaseEnv(
  input: { url: string | undefined; publishableKey: string | undefined },
  names: { url: string; publishableKey: string },
): PublicSupabaseEnv {
  const result = publicSupabaseEnvSchema.safeParse(input);
  if (result.success) return result.data;
  const lines = result.error.issues.map((issue) => {
    const field = issue.path[0] as keyof typeof names | undefined;
    return `- ${field ? names[field] : 'env'}: ${issue.message}`;
  });
  throw new Error(`BetonIQ ortam yapılandırması hatalı:\n${lines.join('\n')}\n.env.example dosyasına bakın.`);
}
