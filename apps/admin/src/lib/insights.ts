import 'server-only';

import { fckFor, predict28, ratioStats, type Prediction, type RatioStats } from '@betoniq/calculations';

import { setResults, type VolumeSample } from './conformity';

export type StrengthPoint = {
  id: string;
  no: string;
  day: string;
  concreteClass: string;
  fck: number | null;
  r7: number | null;
  r28: number | null;
  valid28: boolean;
  site: string | null;
};

export type PredictionRow = StrengthPoint & { prediction: Prediction; stats: RatioStats; basis: 'class' | 'company' };

const trDay = (iso: string) => new Date(Date.parse(iso) + 3 * 3600_000).toISOString().slice(0, 10);

/** One point per sample with its 7- and 28-day set results. */
export function strengthPoints(samples: VolumeSample[]): StrengthPoint[] {
  return samples
    .filter((s) => s.concrete_class)
    .map((s) => {
      const sets = setResults(s.sample_specimens, s.test_sessions);
      const s7 = sets.get(7);
      const s28 = sets.get(28);
      return {
        id: s.id,
        no: s.sample_no,
        day: trDay(s.sampled_at),
        concreteClass: s.concrete_class!,
        fck: fckFor(s.concrete_class, s.sample_specimens[0]?.specimen_type ?? 'cube_150'),
        r7: s7?.valid ? s7.fci : null,
        r28: s28?.fci ?? null,
        valid28: Boolean(s28?.valid),
        site: s.site_name,
      };
    })
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** f7/f28 ratio learned per concrete class, with a company-wide fallback. */
export function learnRatios(points: StrengthPoint[]) {
  const pairs = (list: StrengthPoint[]) => list.filter((p) => p.r7 !== null && p.valid28 && p.r28 !== null).map((p) => ({ f7: p.r7!, f28: p.r28! }));
  const company = ratioStats(pairs(points));
  const byClass = new Map<string, RatioStats>();
  for (const cls of new Set(points.map((p) => p.concreteClass))) {
    const s = ratioStats(pairs(points.filter((p) => p.concreteClass === cls)));
    if (s) byClass.set(cls, s);
  }
  return { company, byClass };
}

/** Samples with a 7-day result but no 28-day result yet, with the prediction. */
export function predictions(points: StrengthPoint[]): PredictionRow[] {
  const { company, byClass } = learnRatios(points);
  const out: PredictionRow[] = [];
  for (const p of points) {
    if (p.r7 === null || p.r28 !== null) continue;
    const stats = byClass.get(p.concreteClass) ?? company;
    if (!stats) continue;
    out.push({ ...p, prediction: predict28(p.r7, stats, p.fck), stats, basis: byClass.has(p.concreteClass) ? 'class' : 'company' });
  }
  return out.sort((a, b) => (a.prediction.risk === b.prediction.risk ? b.day.localeCompare(a.day) : a.prediction.risk === 'high' ? -1 : 1));
}
