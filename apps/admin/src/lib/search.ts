/**
 * Turkish-friendly text matching for list search. "gunes" finds "Güneş", "ISIK" finds
 * "ışık", upper/lower case does not matter. No server-only imports: client components use it too.
 */
const FOLD: Record<string, string> = { ı: 'i', İ: 'i', ş: 's', Ş: 's', ğ: 'g', Ğ: 'g', ü: 'u', Ü: 'u', ö: 'o', Ö: 'o', ç: 'c', Ç: 'c' };

export function foldTr(text: string): string {
  return text
    .replace(/[ıİşŞğĞüÜöÖçÇ]/g, (ch) => FOLD[ch] ?? ch)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every word of `query` must appear somewhere in the haystack (order does not matter). */
export function matchesQuery(haystack: string, query: string): boolean {
  const words = foldTr(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const h = foldTr(haystack);
  return words.every((w) => h.includes(w));
}
