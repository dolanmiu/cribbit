import { distance, type Vec2 } from "../geometry/vec2";
import { drumOf } from "./drums";
import { meadowGrid } from "./grid/meadowGrid";
import { plotAt, type PlotId, type TownGrid } from "./grid/townGrid";
import { isBuilt, lookAt, type Town } from "./town";

/**
 * How high each storey stands on the one below. It's here because walking up
 * one takes time, which whoever has a tool wait on a critter has to know, and
 * the web app builds them to it.
 */
export const storeyHeight = 1.25;

/**
 * Somewhere in the crib, indoors or out: a place on its plan, and which storey
 * it's on, left out on the ground, where nearly everything is. Part of the way
 * from one storey to the next is on the stairs between them.
 */
export type Spot = Vec2 & { readonly storey?: number };

/** Which storey something's on, counting up from 0 at the ground. */
export const storeyOf = ({ storey = 0 }: Partial<Spot>): number => storey;

/** `at` on `storey`, leaving the ground unsaid as every other spot does. */
export const onStorey = ({ x, z }: Vec2, storey: number): Spot => {
  return storey > 0 ? { x, z, storey } : { x, z };
};

/**
 * How far apart two spots are, up and down as well as along, so that nobody
 * takes something on the floor above for something beside them.
 */
export const apart = (a: Spot, b: Spot): number => {
  return Math.hypot(distance(a, b), (storeyOf(a) - storeyOf(b)) * storeyHeight);
};

/** How far off a plot's middle anything on it could be. */
const plotReach = 2;

/**
 * The plot whose floor is under `at` on `storey`, or `null` with none there. A
 * round tower comes out over its plot's sides and into what's beside it, so
 * whatever's within its walls is on its floor, whichever plot that's over.
 */
export const plotUnder = (grid: TownGrid, town: Town, at: Vec2, storey: number): PlotId | null => {
  const tower = grid.plots.find(
    ({ id, middle }) =>
      lookAt(town, id, storey)?.round === true &&
      distance(middle, at) < plotReach &&
      distance(middle, at) < drumOf(grid, town, id, storey).radius,
  );
  const plot = tower?.id ?? plotAt(grid, at)?.id ?? null;

  // The corners of a tower's plot are outside it.
  return tower === undefined && lookAt(town, plot, storey)?.round === true
    ? null
    : isBuilt(town, plot, storey)
      ? plot
      : null;
};

/**
 * Everything on the storey it was put on, or on the next one down there still
 * is, for when a floor is taken away from under it by somebody else.
 */
export const onTheirFloors = <Thing extends { readonly at: Vec2; readonly storey?: number }>(
  town: Town,
  things: readonly Thing[],
): readonly Thing[] => {
  const settled = things.map((thing): Thing => {
    const own = storeyOf(thing);
    let storey = own;

    while (storey > 0 && plotUnder(meadowGrid, town, thing.at, storey) === null) {
      storey -= 1;
    }

    return storey === own ? thing : { ...thing, storey };
  });

  // The very same list where nothing moves, so whatever's worked out from it is still good.
  return settled.some((thing, index) => thing !== things[index]) ? settled : things;
};
