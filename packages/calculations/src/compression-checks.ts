/**
 * Warning checks for compressive tests and fresh-concrete readings. Numbers only,
 * from the owner's licensed standards (no standard text):
 *  - TS EN 12390-3:2019 madde 7: loading rate (0,6 ± 0,2) MPa/s; test room and machine
 *    (20 ± 5) °C ((25 ± 5) °C in hot climates); test within 10 h after leaving the curing
 *    environment; specimen centred within 1 % of its size.
 *  - TS EN 12350-7 madde 1: pressure method is not suitable below 10 mm slump.
 *  - TS 1247: normal conditions = mean ambient temperature +5 … +30 °C.
 * These are warnings only; the lab decides whether a result is kept.
 */

export const LOADING_RATE_MPA_S = { target: 0.6, tolerance: 0.2 } as const;
export const LAB_TEMPERATURE_C = { normal: { target: 20, tolerance: 5 }, hot: { target: 25, tolerance: 5 } } as const;
/** Maximum time between leaving the curing environment and the test (hours). */
export const MAX_HOURS_AFTER_CURING = 10;
/** Smallest slump (mm) for which the pressure-method air test applies. */
export const AIR_TEST_MIN_SLUMP_MM = 10;
/** Ambient temperature range (°C) of normal concreting conditions (TS 1247). */
export const NORMAL_AMBIENT_C = { min: 5, max: 30 } as const;

export type RangeCheck = 'ok' | 'low' | 'high';

function inRange(value: number, min: number, max: number): RangeCheck {
  // A small epsilon so 0.6 − 0.2 and 0.6 + 0.2 do not fail on floating-point noise.
  const eps = 1e-9;
  if (value < min - eps) return 'low';
  if (value > max + eps) return 'high';
  return 'ok';
}

/** Loading rate (MPa/s); `null` when it is not a usable number. */
export function checkLoadingRate(rateMpaPerS: number | null | undefined): RangeCheck | null {
  if (typeof rateMpaPerS !== 'number' || !Number.isFinite(rateMpaPerS) || rateMpaPerS <= 0) return null;
  const { target, tolerance } = LOADING_RATE_MPA_S;
  return inRange(rateMpaPerS, target - tolerance, target + tolerance);
}

/** Laboratory / machine temperature (°C) at the test. */
export function checkLabTemperature(tempC: number | null | undefined, hotClimate = false): RangeCheck | null {
  if (typeof tempC !== 'number' || !Number.isFinite(tempC)) return null;
  const { target, tolerance } = hotClimate ? LAB_TEMPERATURE_C.hot : LAB_TEMPERATURE_C.normal;
  return inRange(tempC, target - tolerance, target + tolerance);
}

/** True when the specimen waited longer than allowed between curing and the test. */
export function exceedsCuringExitTime(hoursSinceCuring: number | null | undefined): boolean {
  return typeof hoursSinceCuring === 'number' && Number.isFinite(hoursSinceCuring) && hoursSinceCuring > MAX_HOURS_AFTER_CURING;
}

/** False when the slump is known and below the limit for the pressure-method air test. */
export function airTestApplicable(slumpMm: number | null | undefined): boolean {
  if (typeof slumpMm !== 'number' || !Number.isFinite(slumpMm)) return true;
  return slumpMm >= AIR_TEST_MIN_SLUMP_MM;
}

/** Ambient temperature against the normal concreting range of TS 1247. */
export function checkAmbientTemperature(tempC: number | null | undefined): RangeCheck | null {
  if (typeof tempC !== 'number' || !Number.isFinite(tempC)) return null;
  return inRange(tempC, NORMAL_AMBIENT_C.min, NORMAL_AMBIENT_C.max);
}

/** Air content is recorded to the nearest 0,1 % (TS EN 12350-7). */
export function roundAir(pct: number): number {
  return Math.round(pct * 10) / 10;
}

/**
 * Time the specimens stay in the mould: at least 16 h and at most 3 days, at (20 ± 5) °C
 * (TS EN 12390-2, from the owner's licensed copy).
 */
export const MOULD_HOURS = { min: 16, max: 72 } as const;

/** Whole-hour-resolution hours between sampling and demoulding; `null` when either time is unusable. */
export function mouldHours(sampledAtIso: string | null | undefined, demouldedAtIso: string | null | undefined): number | null {
  if (!sampledAtIso || !demouldedAtIso) return null;
  const a = Date.parse(sampledAtIso);
  const b = Date.parse(demouldedAtIso);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return null;
  return Math.round(((b - a) / 3_600_000) * 10) / 10;
}

/** Whole minutes between sampling and demoulding, split into hours and minutes; 
ull when unusable. */
export function mouldDuration(sampledAtIso: string | null | undefined, demouldedAtIso: string | null | undefined): { hours: number; minutes: number } | null {
  if (!sampledAtIso || !demouldedAtIso) return null;
  const a = Date.parse(sampledAtIso);
  const b = Date.parse(demouldedAtIso);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return null;
  const total = Math.round((b - a) / 60_000);
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

/** Mould time against 16 h … 3 days; `null` when there is no demoulding time. */
export function checkMouldTime(sampledAtIso: string | null | undefined, demouldedAtIso: string | null | undefined): RangeCheck | null {
  const h = mouldHours(sampledAtIso, demouldedAtIso);
  if (h === null) return null;
  return inRange(h, MOULD_HOURS.min, MOULD_HOURS.max);
}