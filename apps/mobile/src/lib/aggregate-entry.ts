import type { AggregateLimits } from '@betoniq/calculations';
import { parseSizeFraction } from '@betoniq/validation';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';

export type SourceOption = {
  id: string;
  name: string;
  plantId: string | null;
  limits: AggregateLimits;
  fraction: { lower: number; upper: number } | null;
};
export type DeviceOption = { id: string; name: string };

/** Today in Turkey (UTC+3) as yyyy-mm-dd; the web form stores tests the same way. */
export function todayIso(): string {
  return new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
}

export type RangeStatus = 'below' | 'above' | 'edge' | 'inside';

/**
 * Where a value sits against a [min, max] range. "edge" = inside but within 2 points
 * (or 5% of the range) of a limit that is not the trivial 0 / 100 end. ⚠️ owner to confirm the margin.
 */
export function rangeStatus(value: number, min: number | null, max: number | null): RangeStatus {
  if (min !== null && value < min) return 'below';
  if (max !== null && value > max) return 'above';
  const margin = Math.max(1, min !== null && max !== null ? (max - min) * 0.05 : 0);
  if (min !== null && min > 0 && value - min <= margin) return 'edge';
  if (max !== null && max < 100 && max - value <= margin) return 'edge';
  return 'inside';
}

/** Worse of two statuses (below/above > edge > inside). */
export function worseStatus(a: RangeStatus, b: RangeStatus): RangeStatus {
  const rank: Record<RangeStatus, number> = { inside: 0, edge: 1, below: 2, above: 2 };
  return rank[b] > rank[a] ? b : a;
}

/** Accepts "12,5" and "12.5"; empty or invalid -> null. */
export function toNum(v: string): number | null {
  const s = v.trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Active aggregate cards and the lab devices usable for the given test. */
export function useAggregateLookups(deviceTypes: string[]) {
  const { activeCompany } = useCompany();
  const [sources, setSources] = useState<SourceOption[] | null>(null);
  const [devices, setDevices] = useState<DeviceOption[]>([]);
  const [failed, setFailed] = useState(false);
  const types = deviceTypes.join(',');

  // Re-load when the screen comes back into focus (e.g. after adding an aggregate card).
  const [focusTick, setFocusTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setFocusTick((n) => n + 1);
    }, []),
  );

  useEffect(() => {
    if (!activeCompany) return;
    let alive = true;
    const sb = requireSupabase();
    Promise.all([
      sb
        .from('aggregate_sources')
        .select('id, name, plant_id, limits, size_fraction')
        .eq('company_id', activeCompany.company_id)
        .eq('is_active', true)
        .is('deleted_at', null)
        .order('name'),
      sb
        .from('devices')
        .select('id, name')
        .eq('company_id', activeCompany.company_id)
        .eq('status', 'active')
        .is('deleted_at', null)
        .in('device_type', types.split(','))
        .order('name'),
    ]).then(([s, d]) => {
      if (!alive) return;
      setFailed(Boolean(s.error));
      setSources(
        (s.data ?? []).map((r) => ({
          id: r.id,
          name: r.name,
          plantId: r.plant_id,
          limits: (r.limits ?? {}) as AggregateLimits,
          fraction: parseSizeFraction(r.size_fraction),
        })),
      );
      setDevices((d.data ?? []).map((x) => ({ id: x.id, name: x.name })));
    });
    return () => {
      alive = false;
    };
  }, [activeCompany, types, focusTick]);

  return { sources, devices, failed };
}

/** Id of the shared (company-less) test method with this code. */
export async function methodId(code: string): Promise<string | null> {
  const { data } = await requireSupabase().from('test_methods').select('id').is('company_id', null).eq('code', code).maybeSingle();
  return data?.id ?? null;
}
