/**
 * Reads ALL rows of a query by walking its pages (Supabase caps one response
 * at ~1000 rows). Returns whether the safety cap was hit, so screens can warn
 * instead of silently showing incomplete data.
 */
export type Page<T> = { data: T[] | null; error: unknown };

export type AllRows<T> = { rows: T[]; truncated: boolean };

export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<Page<T>>,
  opts: { pageSize?: number; maxRows?: number } = {},
): Promise<AllRows<T> | null> {
  const pageSize = opts.pageSize ?? 1000;
  const maxRows = opts.maxRows ?? 10_000;
  const rows: T[] = [];
  for (let from = 0; from < maxRows; from += pageSize) {
    const to = Math.min(from + pageSize, maxRows) - 1;
    const { data, error } = await page(from, to);
    if (error || !data) return null;
    rows.push(...data);
    if (data.length < to - from + 1) return { rows, truncated: false };
  }
  // The last page was full: there may be more than the cap.
  return { rows, truncated: true };
}
