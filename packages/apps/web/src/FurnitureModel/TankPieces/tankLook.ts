import type { TankBand } from "@punktown/crib";
import type { AquaticPlantKind } from "@punktown/models";

/**
 * How kept a tank looks, broadly, which is all its model draws: how its fish
 * are fed or its plants misted, how clean its water or glass is, whether it
 * was just tended, when flakes drift down or droplets run down the glass, and
 * what's planted in an aquarium. Bands, not levels, so a tank is only drawn
 * again when it looks different.
 */
export type TankLook = {
  readonly tend: TankBand;
  readonly clean: TankBand;
  readonly tended: boolean;
  /** Every plant growing in it, from the back to the top (`plantsIn`). */
  readonly plants: readonly AquaticPlantKind[];
};

/** What a tank is drawn from: whether a critter is watching it, and how well kept it looks. */
export type TankProps = { readonly busy: boolean; readonly tank: TankLook | null };

/** A tank as it's bought, or before its upkeep is heard. */
export const freshLook: TankLook = { tend: "fine", clean: "fine", tended: false, plants: [] };

/** An aquarium's water at each band of clean: clear, cloudy, then green and murky. */
export const waterLooks: Readonly<Record<TankBand, { colour: string; see: number }>> = {
  fine: { colour: "#6cc0d6", see: 0.38 },
  fading: { colour: "#9fc4a0", see: 0.5 },
  neglected: { colour: "#7f945c", see: 0.72 },
};

/** A terrarium's plants at each band of damp: green, yellowing, then dry and brown. */
export const leafLooks: Readonly<Record<TankBand, { colour: string; droop: number }>> = {
  fine: { colour: "#7fb069", droop: 1 },
  fading: { colour: "#a8b56c", droop: 0.85 },
  neglected: { colour: "#c4ac77", droop: 0.62 },
};

/** How many smudges a tank's glass has at each band of clean. */
export const smudgesAt: Readonly<Record<TankBand, number>> = {
  fine: 0,
  fading: 3,
  neglected: 7,
};

/** How fast an aquarium's fish swim at each band of fed: brisk, slower, then sluggish. */
export const swimPace: Readonly<Record<TankBand, number>> = {
  fine: 1,
  fading: 0.7,
  neglected: 0.4,
};
