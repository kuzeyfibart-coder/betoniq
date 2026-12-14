import { describe, expect, it } from 'vitest';

import {
  airTestApplicable,
  checkAmbientTemperature,
  checkLabTemperature,
  checkLoadingRate,
  checkMouldTime,
  exceedsCuringExitTime,
  mouldDuration,
  mouldHours,
  roundAir,
} from './compression-checks';

describe('checkLoadingRate (0,6 ± 0,2 MPa/s)', () => {
  it('accepts the whole band including both ends', () => {
    expect(checkLoadingRate(0.4)).toBe('ok');
    expect(checkLoadingRate(0.6)).toBe('ok');
    expect(checkLoadingRate(0.8)).toBe('ok');
  });
  it('flags too slow and too fast', () => {
    expect(checkLoadingRate(0.39)).toBe('low');
    expect(checkLoadingRate(0.81)).toBe('high');
  });
  it('ignores empty or invalid input', () => {
    expect(checkLoadingRate(null)).toBeNull();
    expect(checkLoadingRate(0)).toBeNull();
    expect(checkLoadingRate(Number.NaN)).toBeNull();
  });
});

describe('checkLabTemperature', () => {
  it('uses 20 ± 5 °C normally', () => {
    expect(checkLabTemperature(15)).toBe('ok');
    expect(checkLabTemperature(25)).toBe('ok');
    expect(checkLabTemperature(14.9)).toBe('low');
    expect(checkLabTemperature(25.1)).toBe('high');
  });
  it('uses 25 ± 5 °C in hot climates', () => {
    expect(checkLabTemperature(30, true)).toBe('ok');
    expect(checkLabTemperature(19, true)).toBe('low');
  });
  it('ignores a missing value', () => {
    expect(checkLabTemperature(null)).toBeNull();
  });
});

describe('other checks', () => {
  it('flags more than 10 h after curing', () => {
    expect(exceedsCuringExitTime(10)).toBe(false);
    expect(exceedsCuringExitTime(10.5)).toBe(true);
    expect(exceedsCuringExitTime(null)).toBe(false);
  });
  it('air test is not applicable below 10 mm slump', () => {
    expect(airTestApplicable(9)).toBe(false);
    expect(airTestApplicable(10)).toBe(true);
    expect(airTestApplicable(null)).toBe(true);
  });
  it('ambient range is +5 … +30 °C', () => {
    expect(checkAmbientTemperature(5)).toBe('ok');
    expect(checkAmbientTemperature(30)).toBe('ok');
    expect(checkAmbientTemperature(4)).toBe('low');
    expect(checkAmbientTemperature(31)).toBe('high');
  });
  it('rounds air to 0,1 %', () => {
    expect(roundAir(4.26)).toBe(4.3);
    expect(roundAir(4.24)).toBe(4.2);
  });
});

describe('mould time (16 h … 3 days)', () => {
  const sampled = '2026-12-14T08:00:00Z';
  it('measures hours between sampling and demoulding', () => {
    expect(mouldHours(sampled, '2026-12-15T08:00:00Z')).toBe(24);
    expect(mouldHours(sampled, '2026-12-14T07:00:00Z')).toBeNull();
    expect(mouldHours(sampled, null)).toBeNull();
    expect(mouldHours('bad', sampled)).toBeNull();
  });
  it('accepts 16 h and 72 h, flags outside', () => {
    expect(checkMouldTime(sampled, '2026-12-15T00:00:00Z')).toBe('ok');
    expect(checkMouldTime(sampled, '2026-12-17T08:00:00Z')).toBe('ok');
    expect(checkMouldTime(sampled, '2026-12-14T23:00:00Z')).toBe('low');
    expect(checkMouldTime(sampled, '2026-12-17T09:00:00Z')).toBe('high');
    expect(checkMouldTime(sampled, null)).toBeNull();
  });
});

describe('mouldDuration', () => {
  it('splits into hours and minutes', () => {
    expect(mouldDuration('2026-12-14T08:00:00Z', '2026-12-14T08:30:00Z')).toEqual({ hours: 0, minutes: 30 });
    expect(mouldDuration('2026-12-14T08:00:00Z', '2026-12-15T09:07:00Z')).toEqual({ hours: 25, minutes: 7 });
    expect(mouldDuration('2026-12-14T08:00:00Z', null)).toBeNull();
  });
});
