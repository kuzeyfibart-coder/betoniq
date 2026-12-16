'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import { matchesQuery } from '@/lib/search';

/**
 * Search box above a server-rendered list. Every row that carries `data-search="..."` is
 * shown or hidden as the user types; rows that match are opened if they are `<details>`.
 * Works on the rows already on the page, so it is instant and needs no request.
 */
export function ListFilter({ placeholder, noMatch, children }: { placeholder: string; noMatch: string; children: ReactNode }) {
  const [q, setQ] = useState('');
  const [shown, setShown] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rows = box.current?.querySelectorAll<HTMLElement>('[data-search]');
    if (!rows) return;
    let n = 0;
    const searching = q.trim() !== '';
    rows.forEach((row) => {
      const ok = matchesQuery(row.dataset.search ?? '', q);
      row.hidden = !ok;
      if (ok) n += 1;
      const details = row.querySelector('details');
      if (details && searching) details.open = ok;
    });
    setShown(n);
  }, [q]);

  return (
    <div>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        className="mb-4 h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent-500 focus:outline-none"
      />
      <div ref={box}>{children}</div>
      {q.trim() !== '' && shown === 0 ? <p className="mt-2 text-sm text-ink-soft">{noMatch}</p> : null}
    </div>
  );
}
