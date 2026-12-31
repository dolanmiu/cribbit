import { chanceOf } from "@punktown/crib/ground";

import { townColours, townHabits } from "../look/paints";
import type { Stuff } from "../sheet/sheet";
import type { RoofPatch } from "./roofLattice";

/** What a roof is laid with, all over. */
export type RoofCover = { readonly stuff: Stuff; readonly colour: string };

/** The one plot that settles anything about a whole roof, so it's the same all over. */
export const speaksFor = ({ plots }: RoofPatch): number => Math.min(...plots);

/** Whether a roof is a garden: never a spire's, which is too steep for grass to hold on. */
export const isLiving = (patch: RoofPatch): boolean =>
  !patch.spire && chanceOf(`living ${patch.storey} ${speaksFor(patch)}`) < townHabits.livingRoofs;

/** What a roof is laid with: turf, or tiles in the colour that goes with its paint. */
export const coverOf = (patch: RoofPatch, tiles: string): RoofCover =>
  isLiving(patch) ? { stuff: "turf", colour: townColours.turf } : { stuff: "tiles", colour: tiles };
