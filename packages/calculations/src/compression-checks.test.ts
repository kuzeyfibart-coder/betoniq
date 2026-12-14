import { describe, expect, it } from 'vitest';

import {
  airTestApplicable,
  checkAmbientTemperature,
  checkLabTemperature,
  checkLoadingRate,
  exceedsCuringExitTime,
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
