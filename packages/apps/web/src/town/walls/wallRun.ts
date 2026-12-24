import {
  outOf,
  type PlotId,
  type Side,
  sideEnds,
  type Town,
  type TownGrid,
} from "@cribbit/crib/ground";

import type { PlotSide } from "../outline";
import type { WallRun } from "../sheet/sheet";
import { townSize } from "../size";
import type { Fitting } from "./facades";
import { wallOver } from "./wallLines";

/** The next wall round a room from one of its own, on into the plot next door where the room carries on. */
const nextRound = (
  grid: TownGrid,
  town: Town,
  storey: number,
  { plot, side }: PlotSide,
  by: 1 | -1,
): PlotSide => {
  const turned = (from: Side): Side => ((from + by + 4) % 4) as Side;
  let at: PlotSide = { plot, side: turned(side) };

  while (wallOver(grid, town, storey, at.plot, at.side) === null) {
    const beside = grid.plots[at.plot].beside[at.side] as PlotId;

    at = { plot: beside, side: turned(grid.plots[beside].beside.indexOf(at.plot) as Side) };
  }

  return at;
};

/** How far along a wall a corner reaches, inside and out, where both walls are cut at one height. */
const byCorner = 0.12;

/** Clear of a door's or a window's frame. */
const byFrame = townSize.frame + 0.02;

/** However near a window is to the corner, the cut takes this far to come down. */
const steepest = 0.08;

/**
 * The wall over one side of a plot, for cutting through: which way it looks,
 * and the walls the room it's round has next to it either way, so the cut can
 * come down off a back wall into a front one without a step. It's down before
 * it comes to a door or a window, so none is ever cut through on the slant.
 */
export const wallRun = (
  grid: TownGrid,
  town: Town,
  storey: number,
  plot: PlotId,
  side: Side,
  holes: readonly Pick<Fitting, "along">[],
): WallRun => {
  const out = outOf(grid, plot, side);
  const [from, to] = sideEnds(grid, plot, side);
  const long = Math.hypot(to.x - from.x, to.z - from.z);
  const [before, after] = ([-1, 1] as const).map((by) => {
    const next = nextRound(grid, town, storey, { plot, side }, by);

    return outOf(grid, next.plot, next.side);
  });

  const [first, last] = [
    Math.min(long, ...holes.map(({ along }) => along[0])),
    Math.max(0, ...holes.map(({ along }) => along[1])),
  ];
  /** How far from an end the cut has come down by, with `clear` of wall there before anything's in it. */
  const downBy = (clear: number) =>
    Math.max(steepest, Math.min(townSize.opened.sweep, clear - byFrame) - byCorner);
  const [fromStart, fromEnd] = [downBy(first), downBy(long - last)];

  return {
    outAt: () => out,
    meets: [before, after],
    fromEnds: ({ x, z }) => {
      const along = ((x - from.x) * (to.x - from.x) + (z - from.z) * (to.z - from.z)) / long;

      return [(along - byCorner) / fromStart, (long - along - byCorner) / fromEnd];
    },
  };
};
