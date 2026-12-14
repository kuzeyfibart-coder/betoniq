/**
 * Cement designations of TS EN 197-1: 27 common cement types, strength classes
 * 32,5 / 42,5 / 52,5 and early-strength classes N / R (L only for CEM III).
 * Only designations (numbers and codes), no standard text. Used for suggestions and
 * a soft format check; the recipe field stays free text because plants also use
 * national or special cements (e.g. sulphate-resisting "-SR").
 */

export const CEMENT_TYPES = [
  'CEM I',
  'CEM II/A-S', 'CEM II/B-S', 'CEM II/A-D', 'CEM II/A-P', 'CEM II/B-P', 'CEM II/A-Q', 'CEM II/B-Q',
  'CEM II/A-V', 'CEM II/B-V', 'CEM II/A-W', 'CEM II/B-W', 'CEM II/A-T', 'CEM II/B-T',
  'CEM II/A-L', 'CEM II/B-L', 'CEM II/A-LL', 'CEM II/B-LL', 'CEM II/A-M', 'CEM II/B-M',
  'CEM III/A', 'CEM III/B', 'CEM III/C', 'CEM IV/A', 'CEM IV/B', 'CEM V/A', 'CEM V/B',
] as const;

export const CEMENT_STRENGTH_CLASSES = ['32,5', '42,5', '52,5'] as const;
export type CementEarlyClass = 'L' | 'N' | 'R';

export type ParsedCement = {
  type: string;
  strengthClass: (typeof CEMENT_STRENGTH_CLASSES)[number];
  early: CementEarlyClass;
  sulphateResisting: boolean;
};

/** Suggestion list for the recipe form: every type with the usual strength and early classes. */
export function cementSuggestions(): string[] {
  const out: string[] = [];
  for (const type of CEMENT_TYPES) {
    for (const cls of CEMENT_STRENGTH_CLASSES) {
      const earlies: CementEarlyClass[] = type.startsWith('CEM III') ? ['L', 'N', 'R'] : ['N', 'R'];
      for (const early of earlies) out.push(`${type} ${cls} ${early}`);
    }
  }
  return out;
}

/**
 * Reads "CEM II/A-LL 42,5 R" (also "42.5", extra spaces, lower case, "-SR" after the type).
 * Returns null when the text is not a designation of the list; this is only a hint, never a block.
 */
export function parseCementDesignation(input: string | null | undefined): ParsedCement | null {
  if (!input) return null;
  const s = input.trim().replace(/\s+/g, ' ').toUpperCase().replace(/(\d),(\d)/g, '$1.$2');
  const m = /^(CEM [IV]+(?:\/[ABC](?:-[A-Z]{1,2})?)?)(-SR ?\d?)? (32\.5|42\.5|52\.5) ([LNR])$/.exec(s);
  if (!m) return null;
  const type = m[1]!;
  if (!(CEMENT_TYPES as readonly string[]).includes(type)) return null;
  const early = m[4] as CementEarlyClass;
  if (early === 'L' && !type.startsWith('CEM III')) return null;
  return {
    type,
    strengthClass: m[3]!.replace('.', ',') as ParsedCement['strengthClass'],
    early,
    sulphateResisting: Boolean(m[2]),
  };
}
