import { isAfloat, type Spot, storeyHeight, storeyOf, type Town } from "@punktown/crib/ground";

import { sceneLevels } from "../sceneLevels";

/** Where somebody is as they go about, and how far down in the water, if they're in it. */
export type Whereabout = Spot & { readonly sunk?: number };

/** Where every critter is, as each keeps it while it walks. */
export type Whereabouts = ReadonlyMap<string, Whereabout>;

/** How high up the floor at a spot is, or the step of the stairs there. */
export const heightAt = (at: Spot): number => storeyOf(at) * storeyHeight;

/** How much of a swimmer is under the water. */
const under = 0.45;

/** How quickly somebody drops into the water, or climbs out, per second. */
const dropRate = 7;

/** How far down somebody so tall is at a spot: up to their shoulders in the sea, and not at all on land or upstairs. */
export const depthAt = (town: Town, at: Spot, height: number): number => {
  return storeyOf(at) === 0 && isAfloat(town, at) ? sceneLevels.sea - height * under : 0;
};

/** One frame's drop or climb between depths, so nobody jumps from one to the other. */
export const settling = (from: number, to: number, delta: number): number => {
  return from + (to - from) * (1 - Math.exp(-dropRate * delta));
};
