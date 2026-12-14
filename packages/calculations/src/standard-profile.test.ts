import { describe, expect, it } from 'vitest';

import {
  checkSlumpDelivery,
  evaluateByProfile,
  evaluateContinuousProduction,
  evaluateInitialProduction,
  normalizeStandardProfile,
  slumpTargetTolerance,
  standardDeviation,
  verifySigma,
} from './standard-profile';

describe('standart profili', () => {
  it('bilinmeyen değerde Türkiye profiline döner', () => {
    expect(normalizeStandardProfile(undefined)).toBe('ts13515');
    expect(normalizeStandardProfile('xx')).toBe('ts13515');
    expect(normalizeStandardProfile('en206')).toBe('en206');
  });
});

describe('EN 206 ilk üretim (Yöntem A)', () => {
  it('ortalama fck+4 ve tek sonuç fck-4 sağlanınca uygun', () => {
    const r = evaluateInitialProduction([38, 39, 40], 35);
    expect(r.groups).toHaveLength(1);
    expect(r.conformity).toBe('conforming');
  });
  it('ortalama fck+4 altında kalırsa uygun değil', () => {
    expect(evaluateInitialProduction([38, 38, 38], 35).conformity).toBe('nonconforming');
  });
  it('tek sonuç fck-4 altındaysa uygun değil', () => {
    expect(evaluateInitialProduction([50, 50, 30.9], 35).conformity).toBe('nonconforming');
  });
  it('3 sonuçtan azsa karar verilmez', () => {
    expect(evaluateInitialProduction([40, 41], 35).conformity).toBe('no_data');
    expect(evaluateInitialProduction([], 35).conformity).toBe('no_data');
  });
  it('3 sonuçtan azken bile fck-4 altı tek sonuç uygunsuz', () => {
    expect(evaluateInitialProduction([30], 35).conformity).toBe('nonconforming');
  });
  it('örtüşmeyen üçlü gruplar ve artık sayısı', () => {
    const r = evaluateInitialProduction([40, 40, 40, 40, 40, 40, 40], 35);
    expect(r.groups).toHaveLength(2);
    expect(r.remainder).toBe(1);
  });
});

describe('EN 206 sürekli üretim (Yöntem B)', () => {
  const fifteen = Array.from({ length: 15 }, () => 40);
  it('15 sonuçtan azsa karar verilmez', () => {
    expect(evaluateContinuousProduction([40, 40], 35, 3).conformity).toBe('no_data');
  });
  it('ortalama fck+1,48σ sağlanırsa uygun', () => {
    // 35 + 1,48×3 = 39,44 → 40 yeterli
    const r = evaluateContinuousProduction(fifteen, 35, 3);
    expect(r.meanRequired).toBe(39.44);
    expect(r.conformity).toBe('conforming');
  });
  it('σ büyükse aynı sonuçlar yetmez', () => {
    // 35 + 1,48×4 = 40,92
    expect(evaluateContinuousProduction(fifteen, 35, 4).conformity).toBe('nonconforming');
  });
});

describe('σ doğrulama (Çizelge 19)', () => {
  it('oran sınırlar içindeyse geçerli', () => {
    const data = Array.from({ length: 15 }, (_, i) => 40 + (i % 2 === 0 ? 2 : -2));
    const sn = standardDeviation(data)!;
    const v = verifySigma(data, sn);
    expect(v.ratio).toBe(1);
    expect(v.withinLimits).toBe(true);
    expect(v.lower).toBe(0.63);
  });
  it('σ çok değiştiyse sınır dışı', () => {
    const data = Array.from({ length: 15 }, (_, i) => 40 + (i % 2 === 0 ? 2 : -2));
    expect(verifySigma(data, 1).withinLimits).toBe(false);
  });
  it('15 sonuçtan azsa belirsiz', () => {
    expect(verifySigma([1, 2, 3], 1).withinLimits).toBeNull();
  });
});

describe('profile göre uygunluk', () => {
  it('Türkiye profili Ek B1 kuralını kullanır', () => {
    // n=3: ortalama ≥ fck+1 yeter
    expect(evaluateByProfile('ts13515', [38, 38, 38], 37).conformity).toBe('conforming');
  });
  it('EN 206 aynı sonuçta fck+4 ister', () => {
    expect(evaluateByProfile('en206', [38, 38, 38], 37).conformity).toBe('nonconforming');
    expect(evaluateByProfile('en206', [41, 41, 41], 37).conformity).toBe('conforming');
  });
});

describe('kıvam toleransı (Çizelge 21 / 23)', () => {
  it('S3 100-150: ±10 tolerans', () => {
    expect(checkSlumpDelivery(90, 'S3')).toBe('ok');
    expect(checkSlumpDelivery(89, 'S3')).toBe('low');
    expect(checkSlumpDelivery(160, 'S3')).toBe('ok');
    expect(checkSlumpDelivery(161, 'S3')).toBe('high');
  });
  it('ilk boşaltmada ±20', () => {
    expect(checkSlumpDelivery(80, 'S3', true)).toBe('ok');
    expect(checkSlumpDelivery(79, 'S3', true)).toBe('low');
  });
  it('S5 üst sınırsız, bilinmeyen sınıf unknown', () => {
    expect(checkSlumpDelivery(300, 'S5')).toBe('ok');
    expect(checkSlumpDelivery(100, null)).toBe('unknown');
  });
  it('hedef değer toleransı', () => {
    expect(slumpTargetTolerance(40)).toBe(10);
    expect(slumpTargetTolerance(70)).toBe(20);
    expect(slumpTargetTolerance(120)).toBe(30);
  });
});
