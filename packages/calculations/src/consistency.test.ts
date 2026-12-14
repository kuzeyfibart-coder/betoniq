import { describe, expect, it } from 'vitest';

import { checkConsistency, consistencyKind, consistencyLabel, CONSISTENCY_CLASSES, CONSISTENCY_RANGES, isConsistencyClass } from './consistency';

describe('consistency classes (TS EN 206 Çizelge 3-6)', () => {
  it('lists 18 classes and every one has a range', () => {
    expect(CONSISTENCY_CLASSES).toHaveLength(18);
    for (const c of CONSISTENCY_CLASSES) expect(CONSISTENCY_RANGES[c]).toBeDefined();
  });
  it('recognises valid classes only', () => {
    expect(isConsistencyClass('SF2')).toBe(true);
    expect(isConsistencyClass('S6')).toBe(false);
    expect(isConsistencyClass('V3')).toBe(false);
    expect(isConsistencyClass(null)).toBe(false);
  });
  it('maps a class to its measured kind', () => {
    expect(consistencyKind('S3')).toBe('slump');
    expect(consistencyKind('F4')).toBe('flow');
    expect(consistencyKind('SF1')).toBe('slump_flow');
    expect(consistencyKind('C2')).toBe('compactability');
    expect(consistencyKind('X')).toBeNull();
  });
  it('checks slump classes', () => {
    expect(checkConsistency(100, 'S3')).toBe('ok');
    expect(checkConsistency(150, 'S3')).toBe('ok');
    expect(checkConsistency(90, 'S3')).toBe('low');
    expect(checkConsistency(160, 'S3')).toBe('high');
    expect(checkConsistency(300, 'S5')).toBe('ok');
  });
  it('checks flow classes with open ends', () => {
    expect(checkConsistency(340, 'F1')).toBe('ok');
    expect(checkConsistency(341, 'F1')).toBe('high');
    expect(checkConsistency(420, 'F3')).toBe('ok');
    expect(checkConsistency(630, 'F6')).toBe('ok');
    expect(checkConsistency(620, 'F6')).toBe('low');
  });
  it('checks slump-flow classes', () => {
    expect(checkConsistency(550, 'SF1')).toBe('ok');
    expect(checkConsistency(651, 'SF1')).toBe('high');
    expect(checkConsistency(760, 'SF3')).toBe('ok');
    expect(checkConsistency(849, 'SF3')).toBe('ok');
    expect(checkConsistency(851, 'SF3')).toBe('high');
  });
  it('checks compactability classes', () => {
    expect(checkConsistency(1.5, 'C0')).toBe('ok');
    expect(checkConsistency(1.3, 'C1')).toBe('ok');
    expect(checkConsistency(1.2, 'C2')).toBe('ok');
    expect(checkConsistency(1.03, 'C3')).toBe('low');
  });
  it('is unknown without a value or a listed class', () => {
    expect(checkConsistency(null, 'S3')).toBe('unknown');
    expect(checkConsistency(100, null)).toBe('unknown');
    expect(checkConsistency(100, 'S9')).toBe('unknown');
  });
  it('builds readable labels', () => {
    expect(consistencyLabel('S3')).toBe('S3 (100–150 mm)');
    expect(consistencyLabel('S5')).toBe('S5 (≥ 220 mm)');
    expect(consistencyLabel('F1')).toBe('F1 (≤ 340 mm)');
    expect(consistencyLabel('C1')).toBe('C1 (1,26–1,45)');
  });
});
