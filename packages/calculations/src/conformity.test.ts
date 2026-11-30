import { describe, expect, it } from 'vitest';

import { checkSlump, evaluateGroup, evaluateSet, fckFor, parseConcreteClass, predict28, ratioStats, travelMinutes } from './index';

describe('TS 13515 Ek B1 - set result', () => {
  it('owner\'s table B1.2 examples: range > 15 % of the mean is invalid', () => {
    // C20/25: 22.0 / 29.1 / 25.4 -> mean 25.5, range 7.1 > 3.8
    expect(evaluateSet([22.0, 29.1, 25.4])).toMatchObject({ fci: 25.5, valid: false, reason: 'range', rangeMpa: 7.1 });
    // C35/45: 48.7 / 49.1 / 48.3 -> mean 48.7, range 0.8
    expect(evaluateSet([48.7, 49.1, 48.3])).toMatchObject({ fci: 48.7, valid: true, reason: 'ok' });
  });

  it('with one specimen excluded, the remaining two give the result', () => {
    // C25/30 example 2: 26.0 excluded for a defect -> 32.3 / 33.1
    expect(evaluateSet([32.3, 33.1])).toMatchObject({ fci: 32.7, valid: true, used: 2 });
    expect(evaluateSet([32.3]).reason).toBe('too_few');
  });

  it('7/28-day rule', () => {
    expect(evaluateSet([30, 31, 32], 33)).toMatchObject({ valid: false, reason: 'below_7_day' });
    // one 28-day specimen below the 7-day result is dropped
    expect(evaluateSet([38, 39, 30], 32)).toMatchObject({ fci: 38.5, used: 2, valid: true });
  });
});

describe('TS 13515 Çizelge B1.3', () => {
  it('n = 1: fci >= fck', () => {
    expect(evaluateGroup([37.5], 37).conformity).toBe('conforming');
    expect(evaluateGroup([36.9], 37).conformity).toBe('nonconforming');
  });
  it('n = 2-4: mean >= fck + 1 and each >= fck - 4', () => {
    const g = evaluateGroup([38, 39, 37], 37);
    expect(g).toMatchObject({ n: 3, fcm: 38, conformity: 'conforming' });
    expect(evaluateGroup([45, 32.9], 37).conformity).toBe('nonconforming'); // 32.9 < 33
  });
  it('n >= 5: mean >= fck + 2', () => {
    expect(evaluateGroup([38, 38, 38, 38, 38], 37).conformity).toBe('nonconforming');
    expect(evaluateGroup([39, 39, 39, 39, 39], 37).conformity).toBe('conforming');
  });
  it('no data', () => {
    expect(evaluateGroup([], 37).conformity).toBe('no_data');
  });
});

describe('classes and checks', () => {
  it('concrete class and fck by specimen', () => {
    expect(parseConcreteClass('C30/37')).toEqual({ cylinder: 30, cube: 37 });
    expect(fckFor('C30/37', 'cube_150')).toBe(37);
    expect(fckFor('C30/37', 'cylinder_150x300')).toBe(30);
    expect(fckFor(null, 'cube_150')).toBeNull();
  });
  it('slump class', () => {
    expect(checkSlump(120, 'S3')).toBe('ok');
    expect(checkSlump(90, 'S3')).toBe('low');
    expect(checkSlump(160, 'S3')).toBe('high');
    expect(checkSlump(260, 'S5')).toBe('ok');
    expect(checkSlump(null, 'S3')).toBe('unknown');
  });
  it('travel minutes', () => {
    expect(travelMinutes('08:40', '09:25')).toBe(45);
    expect(travelMinutes('23:30', '00:20')).toBe(50);
    expect(travelMinutes(null, '09:00')).toBeNull();
  });
});

describe('7 → 28 day prediction (company history)', () => {
  const pairs = [
    { f7: 28, f28: 40 },
    { f7: 27, f28: 39 },
    { f7: 29, f28: 41 },
    { f7: 26.5, f28: 38 },
    { f7: 28.5, f28: 40.5 },
  ];
  it('needs at least 5 pairs', () => {
    expect(ratioStats(pairs.slice(0, 4))).toBeNull();
  });
  it('learns the ratio and predicts', () => {
    const s = ratioStats(pairs)!;
    expect(s.n).toBe(5);
    expect(s.mean).toBeCloseTo(0.7, 2);
    const p = predict28(28, s, 37);
    expect(p.predicted).toBeCloseTo(40, 0);
    expect(p.risk).toBe('ok');
    expect(predict28(24, s, 37).risk).toBe('high'); // ≈ 34.3 < 37
  });
});
