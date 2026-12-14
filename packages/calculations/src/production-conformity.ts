/**
 * Sınıf bazlı üretim uygunluğu (TS EN 206 madde 8.2.1.3, Yöntem A ve B).
 * Girdi: gün/şantiye/sınıf hacimleri (volumes.ts). Her hacimdeki geçerli 28 günlük
 * küme sonuçları kronolojik bir seri olarak sınıfa göre toplanır.
 *
 * Basitleştirme (⚠️ A2:2021 ile teyit): ilk 35 sonuç "başlangıç üretimi" sayılır (Yöntem A);
 * σ bu 35 sonuçtan hesaplanır; sonraki sonuçlar ≥15 olunca Yöntem B uygulanır ve σ doğrulanır.
 */
import {
  evaluateContinuousProduction,
  evaluateInitialProduction,
  standardDeviation,
  verifySigma,
  type ContinuousProductionResult,
  type InitialProductionResult,
  type SigmaVerification,
} from './standard-profile';
import type { Volume } from './volumes';

export const EN206_INITIAL_PHASE_RESULTS = 35;

export type ProductionSeries = {
  concreteClass: string;
  fck: number;
  /** Kronolojik geçerli 28 günlük küme sonuçları */
  results: number[];
  phase: 'initial' | 'continuous';
  initial: InitialProductionResult;
  /** Yalnızca phase = continuous */
  sigma: number | null;
  continuous: ContinuousProductionResult | null;
  sigmaCheck: SigmaVerification | null;
  conformity: 'conforming' | 'nonconforming' | 'no_data';
};

export function productionSeries(volumeList: Volume[]): ProductionSeries[] {
  const byClass = new Map<string, { fck: number; items: { day: string; value: number }[] }>();
  for (const v of volumeList) {
    if (v.fck === null) continue;
    const entry = byClass.get(v.concreteClass) ?? { fck: v.fck, items: [] };
    for (const s of v.samples) {
      if (s.result28?.valid && s.result28.fci !== null) entry.items.push({ day: v.day, value: s.result28.fci });
    }
    byClass.set(v.concreteClass, entry);
  }
  const out: ProductionSeries[] = [];
  for (const [concreteClass, { fck, items }] of byClass) {
    // Aynı gün içinde sıra bilinmediğinden gün sırası esas alınır (kararlı sıralama).
    const results = items.sort((a, b) => a.day.localeCompare(b.day)).map((i) => i.value);
    const initial = evaluateInitialProduction(results.slice(0, EN206_INITIAL_PHASE_RESULTS), fck);
    const afterInitial = results.slice(EN206_INITIAL_PHASE_RESULTS);
    if (results.length > EN206_INITIAL_PHASE_RESULTS) {
      const sigma = standardDeviation(results.slice(0, EN206_INITIAL_PHASE_RESULTS));
      if (sigma !== null && sigma > 0) {
        const continuous = evaluateContinuousProduction(afterInitial, fck, sigma);
        const sigmaCheck = afterInitial.length >= 15 ? verifySigma(afterInitial, sigma) : null;
        out.push({ concreteClass, fck, results, phase: 'continuous', initial, sigma, continuous, sigmaCheck, conformity: continuous.conformity });
        continue;
      }
    }
    out.push({ concreteClass, fck, results, phase: 'initial', initial, sigma: null, continuous: null, sigmaCheck: null, conformity: initial.conformity });
  }
  return out.sort((a, b) => a.concreteClass.localeCompare(b.concreteClass));
}
