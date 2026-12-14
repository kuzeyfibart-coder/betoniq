import { describe, expect, it } from 'vitest';

import { cementSuggestions, parseCementDesignation } from './cement';

describe('parseCementDesignation', () => {
  it('reads common designations', () => {
    expect(parseCementDesignation('CEM I 42,5 R')).toEqual({ type: 'CEM I', strengthClass: '42,5', early: 'R', sulphateResisting: false });
    expect(parseCementDesignation('cem ii/a-ll 32.5 n')).toEqual({ type: 'CEM II/A-LL', strengthClass: '32,5', early: 'N', sulphateResisting: false });
    expect(parseCementDesignation('CEM III/B 42,5 L')?.early).toBe('L');
  });
  it('reads sulphate-resisting cement', () => {
    expect(parseCementDesignation('CEM I-SR 3 52,5 N')?.sulphateResisting).toBe(true);
  });
  it('rejects text that is not a designation', () => {
    expect(parseCementDesignation('Portland 42.5')).toBeNull();
    expect(parseCementDesignation('CEM I 40,0 R')).toBeNull();
    expect(parseCementDesignation('CEM II/A-X 42,5 R')).toBeNull();
    expect(parseCementDesignation('')).toBeNull();
    expect(parseCementDesignation(null)).toBeNull();
  });
  it('allows L only for CEM III', () => {
    expect(parseCementDesignation('CEM I 42,5 L')).toBeNull();
  });
});

describe('cementSuggestions', () => {
  it('only offers designations that parse', () => {
    const list = cementSuggestions();
    expect(list.length).toBeGreaterThan(100);
    for (const item of list) expect(parseCementDesignation(item)).not.toBeNull();
    expect(list).toContain('CEM I 42,5 R');
  });
});
