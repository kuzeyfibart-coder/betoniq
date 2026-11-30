import { evaluateGroup, evaluateSet, fckFor, type GroupResult, type SetResult } from '@betoniq/calculations';

type Res = { sample_specimen_id: string | null; calc_value: number | string | null; status: string };

/** Set results per age for one sample; the valid 7-day result feeds the 28-day rule (TS 13515 Ek B1). */
export function setResults(
  specimens: { id: string; planned_test_age_days: number | null }[],
  sessions: { test_age_days: number | null; results?: Res[]; test_results?: Res[] }[],
): Map<number, SetResult> {
  const valueOf = new Map<string, number>();
  for (const s of sessions) {
    for (const r of s.results ?? s.test_results ?? []) {
      if (r.sample_specimen_id && r.status !== 'invalidated' && r.calc_value !== null) valueOf.set(r.sample_specimen_id, Number(r.calc_value));
    }
  }
  const ages = [...new Set(specimens.map((s) => s.planned_test_age_days).filter((a): a is number => a !== null))].sort((a, b) => a - b);
  const out = new Map<number, SetResult>();
  for (const age of ages) {
    const values = specimens.filter((s) => s.planned_test_age_days === age && valueOf.has(s.id)).map((s) => valueOf.get(s.id)!);
    if (!values.length) continue;
    const seven = age === 28 && out.get(7)?.valid ? out.get(7)!.fci : null;
    out.set(age, evaluateSet(values, seven));
  }
  return out;
}

export type VolumeSample = {
  id: string;
  sample_no: string;
  sampled_at: string;
  concrete_class: string | null;
  site_name: string | null;
  customer_name: string | null;
  sample_specimens: { id: string; specimen_type: string; planned_test_age_days: number | null; status: string }[];
  test_sessions: { test_age_days: number | null; test_results: Res[] }[];
};

export type Volume = {
  key: string;
  day: string;
  site: string | null;
  customer: string | null;
  concreteClass: string;
  fck: number | null;
  samples: { id: string; no: string; result28: SetResult | null; waiting: boolean }[];
  group: GroupResult | null;
};

/** Group samples into concrete volumes (same day, site and class) and evaluate Çizelge B1.3. */
export function volumes(samples: VolumeSample[]): Volume[] {
  const map = new Map<string, Volume>();
  for (const s of samples) {
    if (!s.concrete_class) continue;
    const day = new Date(Date.parse(s.sampled_at) + 3 * 3600_000).toISOString().slice(0, 10);
    const key = `${day}|${s.site_name ?? ''}|${s.concrete_class}`;
    const v =
      map.get(key) ??
      ({
        key,
        day,
        site: s.site_name,
        customer: s.customer_name,
        concreteClass: s.concrete_class,
        fck: fckFor(s.concrete_class, s.sample_specimens[0]?.specimen_type ?? 'cube_150'),
        samples: [],
        group: null,
      } satisfies Volume);
    const r28 = setResults(s.sample_specimens, s.test_sessions).get(28) ?? null;
    const has28 = s.sample_specimens.some((x) => x.planned_test_age_days === 28);
    const pending28 = s.sample_specimens.some((x) => x.planned_test_age_days === 28 && (x.status === 'curing' || x.status === 'ready'));
    v.samples.push({ id: s.id, no: s.sample_no, result28: r28, waiting: has28 && pending28 && !r28 });
    map.set(key, v);
  }
  for (const v of map.values()) {
    const valid = v.samples.filter((x) => x.result28?.valid && x.result28.fci !== null).map((x) => x.result28!.fci!);
    v.group = v.fck !== null ? evaluateGroup(valid, v.fck) : null;
  }
  return [...map.values()].sort((a, b) => b.day.localeCompare(a.day));
}
