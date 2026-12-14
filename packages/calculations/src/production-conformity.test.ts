import { describe, expect, it } from 'vitest';

import { productionSeries } from './production-conformity';
import type { SetResult } from './conformity';
import type { Volume } from './volumes';

const ok = (fci: number): SetResult => ({ fci, valid: true, used: 3, rangeMpa: 1, reason: 'ok' });
function vol(day: string, cls: string, fck: number, values: number[]): Volume {
  return {
    key: `${day}||${cls}`,
    day,
    site: null,
    customer: null,
    concreteClass: cls,
    fck,
    samples: values.map((v, i) => ({ id: `${day}-${i}`, no: `S${i}`, result28: ok(v), waiting: false })),
    group: null,
  };
}

describe('sınıf bazlı üretim uygunluğu', () => {
  it('az sonuçta ilk üretim (Yöntem A)', () => {
    const s = productionSeries([vol('2026-01-01', 'C30/37', 37, [42, 42, 42])]);
    expect(s).toHaveLength(1);
    expect(s[0]!.phase).toBe('initial');
    expect(s[0]!.conformity).toBe('conforming');
  });
  it('sınıflar ayrı serilerdir, fck yoksa atlanır', () => {
    const s = productionSeries([vol('2026-01-01', 'C30/37', 37, [42]), vol('2026-01-01', 'C25/30', 30, [35]), { ...vol('2026-01-02', 'X', 0, [1]), fck: null }]);
    expect(s.map((x) => x.concreteClass)).toEqual(['C25/30', 'C30/37']);
  });
  it('35 sonuçtan sonra sürekli üretime geçer', () => {
    const start = Array.from({ length: 35 }, (_, i) => 40 + (i % 2 === 0 ? 1 : -1));
    const later = Array.from({ length: 15 }, (_, i) => 40 + (i % 2 === 0 ? 1 : -1));
    const s = productionSeries([vol('2026-01-01', 'C30/37', 37, start), vol('2026-03-01', 'C30/37', 37, later)])[0]!;
    expect(s.phase).toBe('continuous');
    expect(s.continuous?.n).toBe(15);
    expect(s.sigmaCheck?.withinLimits).toBe(true);
  });
});
