import { describe, expect, it } from 'vitest';
import {
  companySettingsSchema,
  isSecretSupabaseKey,
  loginSchema,
  parsePublicSupabaseEnv,
  updatePasswordSchema,
} from './index';

const b64url = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (payload: object) => `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(payload)}.signature`;
const names = { url: 'X_URL', publishableKey: 'X_KEY' };

describe('public Supabase env', () => {
  it('accepts a publishable key and normalises the URL', () => {
    const env = parsePublicSupabaseEnv(
      { url: 'https://abc.supabase.co/', publishableKey: 'sb_publishable_abcdefghijklmnopqrstuvwxyz' },
      names,
    );
    expect(env.url).toBe('https://abc.supabase.co');
  });

  it('accepts a legacy anon JWT', () => {
    expect(isSecretSupabaseKey(jwt({ role: 'anon' }))).toBe(false);
  });

  it('rejects service_role JWTs and sb_secret_ keys', () => {
    expect(isSecretSupabaseKey(jwt({ role: 'service_role' }))).toBe(true);
    expect(isSecretSupabaseKey('sb_secret_abcdefghijklmnopqrstuvwxyz')).toBe(true);
    expect(() =>
      parsePublicSupabaseEnv({ url: 'https://abc.supabase.co', publishableKey: jwt({ role: 'service_role' }) }, names),
    ).toThrow(/X_KEY.*service_role/s);
  });

  it('reports missing variables by name', () => {
    expect(() => parsePublicSupabaseEnv({ url: undefined, publishableKey: undefined }, names)).toThrow(/X_URL[\s\S]*X_KEY/);
  });
});

describe('auth schemas', () => {
  it('normalises email', () => {
    expect(loginSchema.parse({ email: '  Ali@Example.COM ', password: 'x' }).email).toBe('ali@example.com');
  });

  it('enforces password strength and confirmation', () => {
    expect(updatePasswordSchema.safeParse({ password: 'kisa1', confirmPassword: 'kisa1' }).success).toBe(false);
    expect(updatePasswordSchema.safeParse({ password: 'GucluSifre2026', confirmPassword: 'Farkli2026xx' }).success).toBe(false);
    expect(updatePasswordSchema.safeParse({ password: 'GucluSifre2026', confirmPassword: 'GucluSifre2026' }).success).toBe(true);
  });
});

describe('company settings schema', () => {
  it('turns empty strings into null and validates formats', () => {
    const parsed = companySettingsSchema.parse({ display_name: 'Anadolu Beton', city: '', postal_code: '34000' });
    expect(parsed.city).toBeNull();
    expect(companySettingsSchema.safeParse({ display_name: 'A B', postal_code: '123' }).success).toBe(false);
    expect(companySettingsSchema.safeParse({ display_name: 'A B', brand_primary_color: 'red' }).success).toBe(false);
  });
});
