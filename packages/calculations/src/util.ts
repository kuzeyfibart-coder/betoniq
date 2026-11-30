/** Rounds half away from zero to `digits` decimals (avoids 1.005 → 1.00 float surprises). */
export function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  // toPrecision(12) removes binary noise such as 1.005 × 100 = 100.49999999999999.
  return (Math.sign(value) * Math.round(Number((Math.abs(value) * factor).toPrecision(12)))) / factor;
}
