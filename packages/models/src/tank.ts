import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * How a fish tank or terrarium has been kept, under
 * `cribs/{cribId}/tanks/{furnitureId}`: the meadow minute its fish were last
 * fed, or its plants last misted, and the minute it was last cleaned. How
 * well kept it is follows from those as the clock runs, as a critter's needs
 * do, so nothing is written while nobody tends it. Buying a tank writes it,
 * fresh, with the piece; any member tends it after, which writes over the
 * minute for whatever they did.
 */
export type TankDocument = {
  /** The meadow minute its fish were last fed, or its plants last misted. */
  readonly tendedAt: number;
  /** The meadow minute it was last cleaned. */
  readonly cleanedAt: number;
  /** Who last tended or cleaned it. */
  readonly keptBy: string;
  readonly keptAt: Timestamp;
};

export const tankSchema: DocumentSchema<TankDocument> = {
  tendedAt: { kind: "int", min: 0, max: limits.minute },
  cleanedAt: { kind: "int", min: 0, max: limits.minute },
  keptBy: { kind: "string", maxLength: limits.id },
  keptAt: { kind: "timestamp" },
};
