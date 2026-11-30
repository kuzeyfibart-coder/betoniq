import { createTranslator, LOCALES, messagesFor, translateMessage, translateServerError, type Messages } from '@betoniq/shared';
import { describe, expect, it } from 'vitest';

import { loginSchema, signUpSchema } from './index';

/** Flattens a dictionary to { 'a.b.c': 'text' }. */
function flatten(obj: object, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'string') out[prefix + k] = v;
    else Object.assign(out, flatten(v as object, `${prefix}${k}.`));
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('translations', () => {
  const tr: Messages = messagesFor('tr');
  const en: Messages = messagesFor('en');
  const trFlat = flatten(tr);
  const dictionaries: Record<string, Messages> = { tr, en };

  it('every language has exactly the Turkish keys, with no empty text', () => {
    for (const locale of LOCALES) {
      const flat = flatten(dictionaries[locale]!);
      expect(Object.keys(flat).sort()).toEqual(Object.keys(trFlat).sort());
      // Empty is allowed only where Turkish is empty too (word-order fragments).
      const empty = Object.entries(flat).filter(([k, v]) => v.trim() === '' && trFlat[k]?.trim() !== '');
      expect(empty).toEqual([]);
    }
  });

  it('translates keys that contain dots (permission codes) in every language', () => {
    for (const locale of LOCALES) {
      const t = createTranslator(locale);
      for (const code of Object.keys(tr.permissions)) {
        const key = `permissions.${code}` as Parameters<typeof t>[0];
        expect(t(key)).toBe((dictionaries[locale]!.permissions as Record<string, string>)[code]);
      }
    }
    expect(createTranslator('tr')('permissions.samples.write')).toBe('Numune kaydı');
  });

  it('keeps the same {variables} in every language', () => {
    const enFlat = flatten(en);
    const mismatched = Object.keys(trFlat).filter((k) => placeholders(trFlat[k]!).join() !== placeholders(enFlat[k] ?? '').join());
    expect(mismatched).toEqual([]);
  });

  it('turns validation keys into text in both languages', () => {
    const r = signUpSchema.safeParse({ full_name: 'A', email: 'x', password: 'a', confirmPassword: 'b', accept_terms: false });
    expect(r.success).toBe(false);
    const messages = r.success ? [] : r.error.issues.map((i) => i.message);
    for (const locale of LOCALES) {
      const t = createTranslator(locale);
      for (const m of messages) {
        const text = translateMessage(t, m);
        expect(text).not.toMatch(/^validation\./);
        expect(text).not.toMatch(/\{\w+\}/);
      }
    }
    const login = loginSchema.safeParse({ email: '', password: '' });
    const first = login.success ? '' : login.error.issues[0]!.message;
    expect(translateMessage(createTranslator('en'), first)).toBe('Enter a valid email address.');
  });

  it('maps Turkish database messages to English', () => {
    expect(translateServerError('Planınız en fazla 3 aktif tesise izin veriyor.', 'en')).toBe('Your plan allows at most 3 active plants.');
    expect(translateServerError('Planınız en fazla 3 aktif tesise izin veriyor.', 'tr')).toBe('Planınız en fazla 3 aktif tesise izin veriyor.');
  });
});
