import { fetchAllPages } from '@betoniq/shared';
import { describe, expect, it } from 'vitest';

/** A fake table of n rows served in ranges like Supabase does. */
const table = (n: number) => (from: number, to: number) =>
  Promise.resolve({ data: Array.from({ length: Math.max(0, Math.min(to + 1, n) - from) }, (_, i) => from + i), error: null });

describe('fetchAllPages', () => {
  it('returns everything past the 1000-row cap, in order, without duplicates', async () => {
    const r = await fetchAllPages(table(2500));
    expect(r?.truncated).toBe(false);
    expect(r?.rows).toHaveLength(2500);
    expect(new Set(r?.rows).size).toBe(2500);
    expect(r?.rows[0]).toBe(0);
    expect(r?.rows.at(-1)).toBe(2499);
  });
  it('handles empty, exact-page and small tables', async () => {
    expect((await fetchAllPages(table(0)))?.rows).toHaveLength(0);
    expect((await fetchAllPages(table(999)))?.rows).toHaveLength(999);
    const exact = await fetchAllPages(table(1000));
    expect(exact?.rows).toHaveLength(1000);
    expect(exact?.truncated).toBe(false);
  });
  it('flags truncation when the safety cap is hit', async () => {
    const r = await fetchAllPages(table(5000), { maxRows: 3000 });
    expect(r?.rows).toHaveLength(3000);
    expect(r?.truncated).toBe(true);
  });
  it('returns null on an error so callers can show an error state', async () => {
    expect(await fetchAllPages(() => Promise.resolve({ data: null, error: new Error('x') }))).toBeNull();
  });
});
