import type { FurnitureSeat } from "./catalogue";

/**
 * Standing in a row in front of a piece, `reach` from its middle, facing it.
 * A solid piece's reach clears its front edge by more than a critter's
 * walking room, so a critter can get there.
 */
export const inFront = (reach: number, across: readonly number[] = [0]): FurnitureSeat[] => {
  return across.map((x) => ({ x, z: reach, facing: Math.PI, rise: 0 }));
};

/** Sitting or lying in the middle of a piece, `rise` off the ground, facing out of its front. */
export const inside = (rise: number): FurnitureSeat[] => {
  return [{ x: 0, z: 0.05, facing: 0, rise }];
};
