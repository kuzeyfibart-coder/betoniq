'use client';

import { createTranslator, LOCALE_TAGS, translateMessage, type Locale, type Translator } from '@betoniq/shared';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';

type I18n = { locale: Locale; t: Translator };

const I18nContext = createContext<I18n>({ locale: 'tr', t: createTranslator('tr') });

/** Gives client components the visitor's language (resolved on the server). */
export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo(() => ({ locale, t: createTranslator(locale) }), [locale]);
  // The <html lang> in the root layout is static (prerendered); keep it in sync.
  useEffect(() => {
    document.documentElement.lang = LOCALE_TAGS[locale].split('-')[0] ?? locale;
  }, [locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT(): Translator {
  return useContext(I18nContext).t;
}

export function useLocale(): Locale {
  return useContext(I18nContext).locale;
}

/** Translates a message that may be an encoded validation key. */
export function useMessage(): (message: string | undefined) => string | undefined {
  const t = useT();
  return (message) => (message ? translateMessage(t, message) : message);
}
