/**
 * Methylene blue value of the 0/2 mm fraction.
 *
 * General method: MB = V1 / M1 × 10  (g of dye per kg of fraction)
 * V1: total volume of dye solution added (ml), M1: mass of the test portion (g).
 * The ×10 assumes the usual 10 g/l dye solution. ⚠️ owner to confirm.
 */
import { CalculationInputError } from './sieve';
import { round } from './util';

export const METHYLENE_BLUE = { method: 'methylene_blue', version: '1.0.0' } as const;

export type MethyleneBlueInput = {
  /** M1 - mass of the 0/2 mm test portion (g) */
  sampleMassG: number;
  /** V1 - total dye solution added (ml) */
  dyeVolumeMl: number;
};

export type MethyleneBlueResult = { mbValue: number };

export function calculateMethyleneBlue(input: MethyleneBlueInput): MethyleneBlueResult {
  if (!Number.isFinite(input.sampleMassG) || input.sampleMassG <= 0) throw new CalculationInputError('sampleMass');
  if (!Number.isFinite(input.dyeVolumeMl) || input.dyeVolumeMl < 0) throw new CalculationInputError('dyeVolume');
  return { mbValue: round((input.dyeVolumeMl / input.sampleMassG) * 10, 2) };
}
