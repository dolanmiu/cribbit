import type { CritterSpecies } from "@punktown/models";

/** How tall each species' figure stands, to the tips of its ears, so a cue can float just above it. */
export const figureHeights: Readonly<Record<CritterSpecies, number>> = {
  frog: 0.9,
  rabbit: 1.33,
  bear: 1.15,
};
