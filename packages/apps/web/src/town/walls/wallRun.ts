import {
  mostStoreys,
  outOf,
  type PlotId,
  type Side,
  sideEnds,
  type Town,
  type TownGrid,
} from "@punktown/crib/ground";

import type { PlotSide } from "../outline";
import type { NextWall, WallRun } from "../sheet/sheet";
import { crownOf, townSize } from "../size";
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

/** The storeys a wall goes through without a break: the one it goes up from, and how many are below its top. */
export type Standing = { readonly from: number; readonly to: number };

/** The storeys the wall over a plot's side at `storey` is one with: all those of wall straight over and under it. */
export const standingAt = (
  grid: TownGrid,
  town: Town,
  plot: PlotId,
  side: Side,
  storey: number,
): Standing => {
  const isWall = (at: number) => {
    const wall = wallOver(grid, town, at, plot, side);

    return wall !== null && wall !== "arch";
  };
  let [from, to] = [storey, storey + 1];

  while (from > 0 && isWall(from - 1)) {
    from -= 1;
  }

  while (to < mostStoreys && isWall(to)) {
    to += 1;
  }

  return { from, to };
};

/**
 * The wall over one side of a plot, for cutting through: which way it looks,
 * how high it goes, and the walls the room it's round has next to it either
 * way, so the cut can come down off a back wall into a front one, or a lower
 * one, without a step. It's the same for every storey of it, or the cut would
 * jump from one to the next, and it's down before it comes to a door or a
 * window on any of them, so none is ever cut through on the slant.
 */
export const wallRun = (
  grid: TownGrid,
  town: Town,
  { plot, side }: PlotSide,
  { from: bottom, to: top }: Standing,
  holes: readonly Pick<Fitting, "along">[],
): WallRun => {
  const out = outOf(grid, plot, side);
  const [from, to] = sideEnds(grid, plot, side);
  const long = Math.hypot(to.x - from.x, to.z - from.z);
  const crown = crownOf(top);
  const [first, last] = [
    Math.min(long, ...holes.map(({ along }) => along[0])),
    Math.max(0, ...holes.map(({ along }) => along[1])),
  ];
  /** How far from an end the cut has come down by, with `clear` of wall there before anything's in it. */
  const downBy = (clear: number) =>
    Math.max(steepest, Math.min(townSize.opened.sweep, clear - byFrame) - byCorner);
  const [fromStart, fromEnd] = [downBy(first), downBy(long - last)];
  /** The wall it meets one way or the other on a storey they both have. */
  const nextWall = (storey: number, by: 1 | -1): NextWall => {
    const next = nextRound(grid, town, storey, { plot, side }, by);

    return {
      out: outOf(grid, next.plot, next.side),
      crown: Math.min(crown, crownOf(standingAt(grid, town, next.plot, next.side, storey).to)),
    };
  };
  const ends = Array.from(
    { length: top - bottom },
    (_, index) => [nextWall(bottom + index, -1), nextWall(bottom + index, 1)] as const,
  );

  return {
    outAt: () => out,
    crown,
    from: bottom,
    // Looking at a floor it doesn't have, it goes by the nearest it does.
    meets: Array.from(
      { length: mostStoreys },
      (_, looked) => ends[Math.min(Math.max(looked, bottom), top - 1) - bottom],
    ),
    fromEnds: ({ x, z }) => {
      const along = ((x - from.x) * (to.x - from.x) + (z - from.z) * (to.z - from.z)) / long;

      return [(along - byCorner) / fromStart, (long - along - byCorner) / fromEnd];
    },
  };
};
