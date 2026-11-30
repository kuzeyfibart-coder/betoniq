/**
 * BetonIQ translations. Turkish (`tr`) is the source language; every other
 * language must provide exactly the same keys - TypeScript enforces this
 * through the `Messages` type, and a test checks that no value is empty.
 *
 * Adding a language: copy `messages/en.ts`, translate the values, add the code
 * to `LOCALES` and register it in `DICTIONARIES`.
 */
import { en } from './messages/en';
import { tr, type Messages } from './messages/tr';

export type { Messages };

export const LOCALES = ['tr', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'tr';

/** Name of each language written in that language (for the switcher). */
export const LOCALE_NAMES: Readonly<Record<Locale, string>> = { tr: 'Türkçe', en: 'English' };

const DICTIONARIES: Readonly<Record<Locale, Messages>> = { tr, en };

/** The whole dictionary of one language (used by the completeness tests). */
export function messagesFor(locale: Locale): Messages {
  return DICTIONARIES[locale];
}

/** BCP 47 tag used for dates/numbers and stored in profiles.locale. */
export const LOCALE_TAGS: Readonly<Record<Locale, string>> = { tr: 'tr-TR', en: 'en-US' };

/** 'en-US', 'EN', 'en_GB' -> 'en'; unknown or empty -> null. */
export function normalizeLocale(value: string | null | undefined): Locale | null {
  if (!value) return null;
  const base = value.trim().toLowerCase().split(/[-_]/)[0];
  return (LOCALES as readonly string[]).includes(base ?? '') ? (base as Locale) : null;
}

/** Best supported language from an Accept-Language header (falls back to Turkish). */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE;
  const ranked = header
    .split(',')
    .map((part) => {
      const [tag, q] = part.trim().split(';q=');
      return { locale: normalizeLocale(tag), q: q ? Number(q) : 1 };
    })
    .filter((x): x is { locale: Locale; q: number } => x.locale !== null)
    .sort((a, b) => b.q - a.q);
  return ranked[0]?.locale ?? DEFAULT_LOCALE;
}

/** Every dot-separated path to a string leaf, e.g. 'auth.login.title'. */
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Messages>;
export type TranslateVars = Record<string, string | number>;
export type Translator = (key: MessageKey, vars?: TranslateVars) => string;

/**
 * Resolves a dot path. Some dictionary keys contain dots themselves (permission
 * codes such as 'samples.write' under `permissions`), so at every level the
 * longest matching key is tried first: 'permissions.samples.write' ->
 * permissions['samples.write'].
 */
function lookup(dict: Messages, key: string): string | undefined {
  const parts = key.split('.');
  const walk = (node: unknown, from: number): string | undefined => {
    if (from === parts.length) return typeof node === 'string' ? node : undefined;
    if (node === null || typeof node !== 'object') return undefined;
    const obj = node as Record<string, unknown>;
    for (let to = parts.length; to > from; to--) {
      const name = parts.slice(from, to).join('.');
      if (Object.hasOwn(obj, name)) {
        const found = walk(obj[name], to);
        if (found !== undefined) return found;
      }
    }
    return undefined;
  };
  return walk(dict, 0);
}

function interpolate(text: string, vars?: TranslateVars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Returns t(key, vars) for one language. Missing keys fall back to Turkish, then to the key. */
export function createTranslator(locale: Locale): Translator {
  const dict = DICTIONARIES[locale] ?? tr;
  return (key, vars) => interpolate(lookup(dict, key) ?? lookup(tr, key) ?? key, vars);
}

/** True when `key` names a message (used for keys carried inside error strings). */
export function isMessageKey(key: string): key is MessageKey {
  return lookup(tr, key) !== undefined;
}

/**
 * Validation messages travel as encoded keys ('validation.textMax?field=fields.city&max=80')
 * so the same zod schemas serve every language. This turns one into text;
 * parameters that are themselves message keys (field names) are translated too.
 */
export function translateMessage(t: Translator, message: string): string {
  const [key, query] = message.split('?');
  if (!key || !isMessageKey(key)) return message;
  const vars: TranslateVars = {};
  if (query) {
    for (const pair of query.split('&')) {
      const [name, raw] = pair.split('=');
      if (!name) continue;
      const value = decodeURIComponent(raw ?? '');
      vars[name] = isMessageKey(value) ? t(value) : value;
    }
  }
  return t(key, vars);
}

/** Translates every value of a { field: message } map. */
export function translateFieldErrors(t: Translator, errors: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(errors).map(([field, msg]) => [field, translateMessage(t, msg)]));
}

/** Date in the user's language, e.g. "30 Kasım 2026" / "November 30, 2026". */
export function formatDate(locale: Locale, value: string | Date | null | undefined, style: 'long' | 'short' = 'long'): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  return date.toLocaleDateString(
    LOCALE_TAGS[locale],
    style === 'long' ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: '2-digit', month: '2-digit', year: 'numeric' },
  );
}
