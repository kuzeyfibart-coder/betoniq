/**
 * Standart profili: şirketin hangi uygunluk kural setine göre çalıştığı.
 *
 *  - `ts13515`: Türkiye. Şantiye nitelik denetimi, TS 13515 (Mart 2025) Ek B1 (conformity.ts).
 *  - `en206`:   Uluslararası çekirdek. TS EN 206 madde 8 (üretici uygunluğu) ve Çizelge 21/23 (kıvam).
 *
 * Değerler TS EN 206:2013+A1:2017 nüshasına göre doğrulandı; güncel A2:2021 ile
 * teyit bekliyor (docs/STANDARDS.md "TS EN 206 ile doğrulanan değerler").
 * Standart metni kopyalanmadı; yalnızca madde/çizelge no ve sayısal parametreler.
 */
import { evaluateGroup, type GroupResult } from './conformity';
import { round } from './util';

export const STANDARD_PROFILES = ['ts13515', 'en206'] as const;
export type StandardProfile = (typeof STANDARD_PROFILES)[number];
export const DEFAULT_STANDARD_PROFILE: StandardProfile = 'ts13515';

export const EN206_METHOD = { method: 'en206_clause_8', version: '1.0.0' } as const;

export function isStandardProfile(value: unknown): value is StandardProfile {
  return typeof value === 'string' && (STANDARD_PROFILES as readonly string[]).includes(value);
}

/** Bilinmeyen/boş değerde varsayılan (Türkiye) profile döner. */
export function normalizeStandardProfile(value: unknown): StandardProfile {
  return isStandardProfile(value) ? value : DEFAULT_STANDARD_PROFILE;
}

// ---------------------------------------------------------------------------
// İstatistik yardımcıları
// ---------------------------------------------------------------------------

export function mean(values: number[]): number | null {
  const v = values.filter((x) => Number.isFinite(x));
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
}

/** Örnek standart sapması (n−1). En az 2 değer gerekir. */
export function standardDeviation(values: number[]): number | null {
  const v = values.filter((x) => Number.isFinite(x));
  if (v.length < 2) return null;
  const m = v.reduce((s, x) => s + x, 0) / v.length;
  const ss = v.reduce((s, x) => s + (x - m) ** 2, 0);
  return Math.sqrt(ss / (v.length - 1));
}

// ---------------------------------------------------------------------------
// EN 206 madde 8.2.1.3: basınç dayanımı uygunluğu
// ---------------------------------------------------------------------------

/** 8.2.1.3.1: her tek sonuç fci ≥ fck − 4 N/mm². */
export const EN206_MIN_OFFSET = 4;
/** Yöntem A (ilk üretim): ardışık 3 sonucun ortalaması ≥ fck + 4. */
export const EN206_INITIAL_MEAN_OFFSET = 4;
export const EN206_INITIAL_GROUP_SIZE = 3;
/** Yöntem B (sürekli üretim): ortalama ≥ fck + 1,48σ, en az 15 sonuç. */
export const EN206_CONTINUOUS_K = 1.48;
export const EN206_CONTINUOUS_MIN_N = 15;

export type En206Group = {
  /** Gruptaki sonuçların (girdideki) indeksleri */
  indices: number[];
  fcm: number;
  meanOk: boolean;
  minOk: boolean;
  ok: boolean;
};

export type InitialProductionResult = {
  n: number;
  /** Ardışık, örtüşmeyen üçlü gruplar (standart notu: kriter örtüşmeyen sonuçlara göre geliştirilmiştir) */
  groups: En206Group[];
  /** Tamamlanamayan artık sonuçlar (3'ten az) */
  remainder: number;
  /** Her tek sonuç fci ≥ fck − 4 */
  singleResultsOk: boolean;
  lowest: number | null;
  conformity: 'conforming' | 'nonconforming' | 'no_data';
};

/** Yöntem A. `results` kronolojik sıradaki geçerli deney sonuçlarıdır. */
export function evaluateInitialProduction(results: number[], fck: number): InitialProductionResult {
  const r = results.filter((x) => Number.isFinite(x));
  const n = r.length;
  if (n === 0) {
    return { n, groups: [], remainder: 0, singleResultsOk: true, lowest: null, conformity: 'no_data' };
  }
  const minRequired = fck - EN206_MIN_OFFSET;
  const lowest = Math.min(...r);
  const singleResultsOk = lowest >= minRequired;
  const groups: En206Group[] = [];
  const size = EN206_INITIAL_GROUP_SIZE;
  for (let i = 0; i + size <= n; i += size) {
    const slice = r.slice(i, i + size);
    const fcm = round(slice.reduce((s, x) => s + x, 0) / size, 1);
    const meanOk = fcm >= fck + EN206_INITIAL_MEAN_OFFSET;
    const minOk = Math.min(...slice) >= minRequired;
    groups.push({ indices: slice.map((_, k) => i + k), fcm, meanOk, minOk, ok: meanOk && minOk });
  }
  const remainder = n - groups.length * size;
  if (groups.length === 0) {
    // 3 sonuca ulaşılmadı: yalnızca tek sonuç ölçütü uygulanabilir, karar verilemez (bekle).
    return { n, groups, remainder, singleResultsOk, lowest, conformity: singleResultsOk ? 'no_data' : 'nonconforming' };
  }
  const allOk = singleResultsOk && groups.every((g) => g.ok);
  return { n, groups, remainder, singleResultsOk, lowest, conformity: allOk ? 'conforming' : 'nonconforming' };
}

export type ContinuousProductionResult = {
  n: number;
  fcm: number | null;
  sigma: number;
  meanRequired: number | null;
  meanOk: boolean | null;
  minRequired: number;
  minOk: boolean | null;
  lowest: number | null;
  conformity: 'conforming' | 'nonconforming' | 'no_data';
};

/**
 * Yöntem B. `sigma` önceden doğrulanmış standart sapmadır (≥ 35 ardışık sonuçtan,
 * bkz. verifySigma). En az 15 sonuç yoksa karar verilmez.
 */
export function evaluateContinuousProduction(results: number[], fck: number, sigma: number): ContinuousProductionResult {
  const r = results.filter((x) => Number.isFinite(x));
  const n = r.length;
  const minRequired = fck - EN206_MIN_OFFSET;
  if (n < EN206_CONTINUOUS_MIN_N || !Number.isFinite(sigma) || sigma < 0) {
    return { n, fcm: n ? round(r.reduce((s, x) => s + x, 0) / n, 1) : null, sigma, meanRequired: null, meanOk: null, minRequired, minOk: null, lowest: n ? Math.min(...r) : null, conformity: 'no_data' };
  }
  const fcm = round(r.reduce((s, x) => s + x, 0) / n, 1);
  const meanRequired = round(fck + EN206_CONTINUOUS_K * sigma, 2);
  const lowest = Math.min(...r);
  const meanOk = fcm >= meanRequired;
  const minOk = lowest >= minRequired;
  return { n, fcm, sigma, meanRequired, meanOk, minRequired, minOk, lowest, conformity: meanOk && minOk ? 'conforming' : 'nonconforming' };
}

/** Çizelge 19: mevcut σ ile yeni sn oranı sınırları. n ≥ 35 için 35 satırı (L.1 bağıntısı nüshada doğrulanacak). */
const SIGMA_RATIO_LIMITS: ReadonlyArray<{ minN: number; lower: number; upper: number }> = [
  { minN: 35, lower: 0.76, upper: 1.24 },
  { minN: 30, lower: 0.74, upper: 1.26 },
  { minN: 25, lower: 0.72, upper: 1.28 },
  { minN: 20, lower: 0.68, upper: 1.31 },
  { minN: 15, lower: 0.63, upper: 1.37 },
];

export type SigmaVerification = {
  n: number;
  ratio: number | null;
  lower: number | null;
  upper: number | null;
  /** Oran sınırlar içindeyse mevcut σ geçerliliğini korur */
  withinLimits: boolean | null;
};

/** `currentSigma` uygulanan σ; `results` değerlendirme dönemindeki sonuçlar (en az 15). */
export function verifySigma(results: number[], currentSigma: number): SigmaVerification {
  const r = results.filter((x) => Number.isFinite(x));
  const n = r.length;
  const sn = standardDeviation(r);
  const row = SIGMA_RATIO_LIMITS.find((l) => n >= l.minN);
  if (!row || sn === null || !(currentSigma > 0)) return { n, ratio: null, lower: null, upper: null, withinLimits: null };
  const ratio = round(sn / currentSigma, 3);
  return { n, ratio, lower: row.lower, upper: row.upper, withinLimits: ratio >= row.lower && ratio <= row.upper };
}

// ---------------------------------------------------------------------------
// Profil'e göre uygunluk (ortak çıktı)
// ---------------------------------------------------------------------------

export type ProfileConformity = {
  profile: StandardProfile;
  method: string;
  conformity: 'conforming' | 'nonconforming' | 'no_data';
  n: number;
  fcm: number | null;
};

export type ProfileEvalOptions = {
  /** en206: üretim evresi. Varsayılan 'initial' (ilk üretim, Yöntem A). */
  phase?: 'initial' | 'continuous';
  /** en206 + continuous: doğrulanmış σ */
  sigma?: number;
};

/** Şirketin profiline göre bir beton hacmi/dönemi için uygunluk kararı. */
export function evaluateByProfile(
  profile: StandardProfile,
  results: number[],
  fck: number,
  options: ProfileEvalOptions = {},
): ProfileConformity {
  if (profile === 'ts13515') {
    const g: GroupResult = evaluateGroup(results, fck);
    return { profile, method: 'ts13515_annex_b1', conformity: g.conformity, n: g.n, fcm: g.fcm };
  }
  if (options.phase === 'continuous' && options.sigma !== undefined) {
    const c = evaluateContinuousProduction(results, fck, options.sigma);
    return { profile, method: `${EN206_METHOD.method}_b`, conformity: c.conformity, n: c.n, fcm: c.fcm };
  }
  const a = evaluateInitialProduction(results, fck);
  const fcm = mean(results);
  return { profile, method: `${EN206_METHOD.method}_a`, conformity: a.conformity, n: a.n, fcm: fcm === null ? null : round(fcm, 1) };
}

// ---------------------------------------------------------------------------
// EN 206 Çizelge 21: teslim noktasında kıvam toleransı (çökme)
// ---------------------------------------------------------------------------

/** Sınıf sınırından izin verilen sapma, mm. İlk boşaltılan beton için daha geniş. */
export const SLUMP_DELIVERY_TOLERANCE_MM = { normal: 10, firstDischarge: 20 } as const;

const SLUMP_CLASS_LIMITS: Record<string, { min: number; max: number | null }> = {
  S1: { min: 10, max: 40 },
  S2: { min: 50, max: 90 },
  S3: { min: 100, max: 150 },
  S4: { min: 160, max: 210 },
  S5: { min: 220, max: null },
};

/** Sınıf sınırlarına tolerans eklenmiş değerlendirme (Çizelge 21). */
export function checkSlumpDelivery(
  slumpMm: number | null | undefined,
  cls: string | null | undefined,
  firstDischarge = false,
): 'ok' | 'low' | 'high' | 'unknown' {
  if (slumpMm === null || slumpMm === undefined || !cls || !(cls in SLUMP_CLASS_LIMITS)) return 'unknown';
  const lim = SLUMP_CLASS_LIMITS[cls]!;
  const tol = firstDischarge ? SLUMP_DELIVERY_TOLERANCE_MM.firstDischarge : SLUMP_DELIVERY_TOLERANCE_MM.normal;
  if (slumpMm < lim.min - tol) return 'low';
  if (lim.max !== null && slumpMm > lim.max + tol) return 'high';
  return 'ok';
}

/** Çizelge 23: hedef değerli çökme için tolerans (mm). */
export function slumpTargetTolerance(targetMm: number): number {
  if (targetMm <= 40) return 10;
  if (targetMm < 100) return 20;
  return 30;
}
