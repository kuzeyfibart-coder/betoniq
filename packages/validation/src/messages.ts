import type { MessageKey } from '@betoniq/shared';

/**
 * Encodes a validation message as a translation key plus parameters, e.g.
 * msg('validation.textMax', { field: 'fields.city', max: 80 }) ->
 * 'validation.textMax?field=fields.city&max=80'. The UI turns it into text with
 * translateMessage() from @betoniq/shared, so schemas work in every language.
 */
export function msg(key: MessageKey, params?: Record<string, string | number>): string {
  if (!params) return key;
  const query = Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${key}?${query}`;
}
