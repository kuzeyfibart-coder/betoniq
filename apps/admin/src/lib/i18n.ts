import 'server-only';

import {
  createTranslator,
  localeFromAcceptLanguage,
  normalizeLocale,
  translateFieldErrors,
  translateServerError,
  type Locale,
  type Translator,
} from '@betoniq/shared';
import { fieldErrors } from '@betoniq/validation';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';

/** Cookie holding the chosen interface language ('tr' | 'en'). */
export const LOCALE_COOKIE = 'betoniq_locale';

/**
 * The visitor's language: an explicit choice (cookie) wins, otherwise the
 * browser's Accept-Language header, otherwise Turkish. Reads request data, so
 * callers render inside <Suspense> (Cache Components).
 */
export const getLocale = cache(async (): Promise<Locale> => {
  const chosen = normalizeLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  if (chosen) return chosen;
  return localeFromAcceptLanguage((await headers()).get('accept-language'));
});

export const getT = cache(async (): Promise<Translator> => createTranslator(await getLocale()));

/** zod issues -> translated { field: message } for form actions. */
export async function formFieldErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): Promise<Record<string, string>> {
  return translateFieldErrors(await getT(), fieldErrors(issues));
}

/** Turkish server/database message -> message in the visitor's language. */
export async function localizeError(message: string | null | undefined): Promise<string> {
  return translateServerError(message, await getLocale());
}
