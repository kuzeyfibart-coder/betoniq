import {
  createTranslator,
  DEFAULT_LOCALE,
  LOCALE_TAGS,
  normalizeLocale,
  translateMessage,
  type Locale,
  type Translator,
} from '@betoniq/shared';
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { requireSupabase } from '@/lib/supabase';

const STORAGE_KEY = 'betoniq_locale';

type I18n = {
  locale: Locale;
  t: Translator;
  /** Saves the choice on the device and, when signed in, on the profile (emails follow it). */
  setLocale: (locale: Locale) => Promise<void>;
};

const I18nContext = createContext<I18n>({
  locale: DEFAULT_LOCALE,
  t: createTranslator(DEFAULT_LOCALE),
  setLocale: async () => undefined,
});

/** The phone's language if we support it, otherwise Turkish. */
function deviceLocale(): Locale {
  for (const l of getLocales()) {
    const match = normalizeLocale(l.languageTag) ?? normalizeLocale(l.languageCode);
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}

async function readStored(): Promise<Locale | null> {
  try {
    const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(STORAGE_KEY) : await SecureStore.getItemAsync(STORAGE_KEY);
    return normalizeLocale(raw);
  } catch {
    return null;
  }
}

async function writeStored(locale: Locale): Promise<void> {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(STORAGE_KEY, locale);
    else await SecureStore.setItemAsync(STORAGE_KEY, locale);
  } catch {
    // Not critical: the device language is used next time.
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(deviceLocale);

  useEffect(() => {
    void readStored().then((stored) => {
      if (stored) setLocaleState(stored);
    });
  }, []);

  const setLocale = useCallback(async (next: Locale) => {
    setLocaleState(next);
    await writeStored(next);
    const supabase = requireSupabase();
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return;
    await Promise.all([
      supabase.from('profiles').update({ locale: LOCALE_TAGS[next] }).eq('id', userId),
      supabase.auth.updateUser({ data: { locale: next } }),
    ]);
  }, []);

  const value = useMemo(() => ({ locale, t: createTranslator(locale), setLocale }), [locale, setLocale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  return useContext(I18nContext);
}

export function useT(): Translator {
  return useContext(I18nContext).t;
}

/** Translates a message that may be an encoded validation key. */
export function useMessage(): (message: string | undefined) => string | undefined {
  const t = useT();
  return (message) => (message ? translateMessage(t, message) : message);
}
