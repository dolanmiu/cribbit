import type { Vec2 } from "../geometry/vec2";
import { householdScale } from "../scale";
import { meadowGrid } from "../town/grid/meadowGrid";
import { outOf, type Plot, type PlotId, sides } from "../town/grid/townGrid";
import type { OpenPlots } from "./openPlots";

/** How far a critter's middle keeps from anything it walks round, near enough half its width. */
export const clearance = 0.3 * householdScale;

/** Something of the household's as it would stand: the ground it covers, and where critters go to use it. */
export type Standing = {
  /** What critters walk round, or `null` for something they only ever walk over. */
  readonly blocks: { readonly at: Vec2; readonly width: number; readonly depth: number } | null;
  readonly stands: readonly Vec2[];
};

/** Where the household's things stand so far, and what one more would shut in. */
export type ElbowRoom = {
  /**
   * How much worse off everyone would be for something standing on `plot`: 0
   * for not at all, more for having to swim round it, and `Infinity` for
   * leaving it, or something already out, where nobody could reach it.
   */
  readonly cost: (plot: PlotId, thing: Standing) => number;
  readonly fill: (plot: PlotId, thing: Standing) => void;
  /** Whether a critter could stand at a place without being in the way of anything. */
  readonly isClear: (at: Vec2) => boolean;
};

/** Whether a place is on the ground something covers, or too near it to stand. */
const covers = ({ blocks }: Standing, { x, z }: Vec2): boolean => {
  return (
    blocks !== null &&
    Math.abs(x - blocks.at.x) < blocks.width / 2 + clearance &&
    Math.abs(z - blocks.at.z) < blocks.depth / 2 + clearance
  );
};

/** What having to swim round something, or up to it, counts for against a place. */
const swimming = 3;

/** The plot next door on the side something on `plot` is used from. */
const doorstepOf = (plot: PlotId, { blocks, stands }: Standing): PlotId | null => {
  const from = blocks?.at ?? meadowGrid.plots[plot].middle;
  const to = stands[stands.length - 1] ?? from;
  const towards = (side: (typeof sides)[number]) => {
    const out = outOf(meadowGrid, plot, side);

    return out.x * (to.x - from.x) + out.z * (to.z - from.z);
  };

  return meadowGrid.plots[plot].beside[
    sides.reduce((best, side) => (towards(side) > towards(best) ? side : best))
  ];
};

/** Whether leaving a plot out of the ones that can be crossed cuts any of those round it off from each other. */
const parts = (isOpen: (plot: PlotId) => boolean, plot: PlotId): boolean => {
  const round = meadowGrid.plots[plot].beside.filter(
    (next): next is PlotId => next !== null && isOpen(next),
  );
  const [first] = round;

  if (first === undefined) {
    return false;
  }

  const reached = new Set([plot, first]);
  const missing = new Set(round.slice(1));
  // Nearest first, since there's nearly always a way round close by.
  const queue = [first];

  for (let at = queue.shift(); at !== undefined && missing.size > 0; at = queue.shift()) {
    for (const next of meadowGrid.plots[at].beside) {
      if (next !== null && !reached.has(next) && isOpen(next)) {
        reached.add(next);
        missing.delete(next);
        queue.push(next);
      }
    }
  }

  return missing.size > 0;
};

/**
 * Keeps track of the way round the household's things as they're put out, so
 * that every one of them can still be got to however many there are: each has
 * the plot in front of it kept clear, and none goes where it would close off
 * the only way to somewhere else.
 */
export const elbowRoom = ({ lawn, ways, sea }: OpenPlots): ElbowRoom => {
  const dry = new Set([...lawn, ...ways].map(({ id }: Plot) => id));
  const wet = new Set(sea.map(({ id }) => id));
  const doorsteps = new Set<PlotId>();
  const out: Standing[] = [];
  const isDryWay = (plot: PlotId) => dry.has(plot);
  const isWay = (plot: PlotId) => dry.has(plot) || wet.has(plot);
  const isClear = (at: Vec2) => out.every((thing) => !covers(thing, at));
  const isInTheWay = (thing: Standing) =>
    !thing.stands.every(isClear) ||
    out.some(({ stands }) => stands.some((stand) => covers(thing, stand)));

  return {
    isClear,
    cost: (plot, thing) => {
      if (doorsteps.has(plot) || isInTheWay(thing)) {
        return Infinity;
      }

      if (thing.blocks === null) {
        return 0;
      }

      const doorstep = doorstepOf(plot, thing);

      if (doorstep === null || !isWay(doorstep) || parts(isWay, plot)) {
        return Infinity;
      }

      return isDryWay(doorstep) && !parts(isDryWay, plot) ? 0 : swimming;
    },
    fill: (plot, thing) => {
      const doorstep = thing.blocks === null ? null : doorstepOf(plot, thing);

      out.push(thing);

      // What's only walked over leaves the way across it open.
      if (thing.blocks !== null) {
        dry.delete(plot);
      }

      if (doorstep !== null) {
        doorsteps.add(doorstep);
      }
    },
  };
};
