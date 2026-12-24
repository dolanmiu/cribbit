import { normalise, sub, type Vec2 } from "../../geometry/vec2";
import type { Area } from "../../lot/lot";
import { pairUp, quartered } from "./quads";
import { seededRandom } from "./random";
import { relaxed } from "./relax";
import { lineKey, triangulate } from "./triangles";

/** A plot's number, which is how a stored block or path names it, so a grid's plots are never renumbered. */
export type PlotId = number;

/** Which of a plot's four sides, counting anticlockwise in x–z: side `n` runs from corner `n` to the next. */
export type Side = 0 | 1 | 2 | 3;

export const sides: readonly Side[] = [0, 1, 2, 3];

/** One four-sided plot of the meadow, the least ground anything is built on. */
export type Plot = {
  readonly id: PlotId;
  /** Its corners, as places in the grid's `points`, anticlockwise in x–z. */
  readonly corners: readonly number[];
  readonly middle: Vec2;
  /** The plot over each side, or `null` at the meadow's edge. */
  readonly beside: readonly (PlotId | null)[];
};

/** The whole meadow marked out in plots that meet corner to corner. */
export type TownGrid = {
  readonly points: readonly Vec2[];
  readonly plots: readonly Plot[];
};

/** How a grid is laid: how many triangles it starts from, the chance it's paired by, and how long it's eased. */
export type GridPattern = {
  readonly across: number;
  readonly down: number;
  readonly seed: number;
  readonly rounds: number;
};

/** The side straight across a plot from `side`. */
export const oppositeSide = (side: Side): Side => ((side + 2) % 4) as Side;

/** The two ends of a plot's side, anticlockwise. */
export const sideEnds = (grid: TownGrid, plot: PlotId, side: Side): readonly [Vec2, Vec2] => {
  const { corners } = grid.plots[plot];

  return [grid.points[corners[side]], grid.points[corners[(side + 1) % 4]]];
};

/** Which way is straight out of a plot over one of its sides. */
export const outOf = (grid: TownGrid, plot: PlotId, side: Side): Vec2 => {
  const [from, to] = sideEnds(grid, plot, side);
  const along = normalise(sub(to, from));

  return { x: along.z, z: -along.x };
};

/** Whether `at` is inside the outline `corners` go round anticlockwise. */
const isWithin = (corners: readonly Vec2[], at: Vec2): boolean => {
  return corners.every((from, index) => {
    const to = corners[(index + 1) % corners.length];

    return (to.x - from.x) * (at.z - from.z) - (to.z - from.z) * (at.x - from.x) >= 0;
  });
};

/** The plot `at` is on, or `null` off the meadow. */
export const plotAt = (grid: TownGrid, at: Vec2): Plot | null => {
  return (
    grid.plots.find(({ corners }) =>
      isWithin(
        corners.map((corner) => grid.points[corner]),
        at,
      ),
    ) ?? null
  );
};

/**
 * Marks `lot` out in plots, the way Townscaper does: fill it with triangles,
 * join them in pairs by chance, cut what's left into four-sided plots, then
 * ease them all towards squares. Nothing lines up, so a row of houses leans
 * and curves by itself however plainly it's clicked in.
 */
export const layGrid = (lot: Area, { across, down, seed, rounds }: GridPattern): TownGrid => {
  const random = seededRandom(seed);
  const { points, faces } = relaxed(
    quartered(pairUp(triangulate(lot, across, down), random)),
    lot,
    rounds,
  );
  const owners = new Map<string, PlotId[]>();

  faces.forEach((corners, plot) =>
    corners.forEach((corner, side) => {
      const key = lineKey(corner, corners[(side + 1) % 4]);

      owners.set(key, [...(owners.get(key) ?? []), plot]);
    }),
  );

  const plots = faces.map((corners, id): Plot => {
    const outline = corners.map((corner) => points[corner]);
    const middle = {
      x: outline.reduce((sum, { x }) => sum + x, 0) / 4,
      z: outline.reduce((sum, { z }) => sum + z, 0) / 4,
    };

    return {
      id,
      corners,
      middle,
      beside: corners.map(
        (corner, side) =>
          owners.get(lineKey(corner, corners[(side + 1) % 4]))?.find((plot) => plot !== id) ?? null,
      ),
    };
  });

  return { points, plots };
};
