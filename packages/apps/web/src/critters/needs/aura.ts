import { type CritterNeeds, lowBelow } from "@punktown/crib";

/**
 * What hangs about a critter for how clean it is: wisps of stink while it's
 * grubby, and sparkles for a while after a wash.
 */
export type Aura = "grubby" | "fresh";

/**
 * How clean a critter stays sparkling after a wash: a wash ends at 95, and
 * hygiene runs down 3 an hour, so the sparkle lasts the best part of two
 * meadow hours.
 */
export const freshFrom = 90;

/**
 * The aura a critter has, if any. It is grubby once its hygiene is low, as
 * its card says, and fresh just after a wash; while it's washing it has
 * neither, since the bathroom's own suds and steam say so.
 */
export const auraOf = ({ levels, tending }: CritterNeeds): Aura | null => {
  if (tending === "hygiene") {
    return null;
  }

  if (levels.hygiene < lowBelow) {
    return "grubby";
  }

  return levels.hygiene >= freshFrom ? "fresh" : null;
};
