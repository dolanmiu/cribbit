import {
  isBuilt,
  isJoined,
  isLand,
  lookAt,
  type PlotId,
  type Side,
  sideEnds,
  sides,
  type Town,
  type TownGrid,
  type Vec2,
} from "@punktown/crib/ground";

/**
 * What stands on the line between two plots, at one storey: a house's outside
 * wall, a wall two houses share, or an arch holding up a house with nothing
 * under it.
 */
export type WallKind = "outer" | "party" | "arch";

/** The storey below the ground, where a house built out over the sea stands on arches in the water. */
export const inWater = -1;

/**
 * Whether a plot is open at `storey` with a square building over it, which
 * arches hold up. Under the ground floor, that's a building over the sea.
 */
export const isUnder = (town: Town, plot: PlotId | null, storey: number): boolean => {
  const above = lookAt(town, plot, storey + 1);

  return (
    above !== null &&
    !above.round &&
    !isBuilt(town, plot, storey) &&
    !(storey === inWater && isLand(town, plot))
  );
};

/** Whether a square building stands on `plot` at `storey`. A round one has walls of its own. */
export const isSquare = (town: Town, plot: PlotId | null, storey: number): boolean => {
  return lookAt(town, plot, storey)?.round === false;
};

/** What `plot` has over one of its sides at `storey`, as seen from inside it, or `null` for nothing. */
export const wallOver = (
  grid: TownGrid,
  town: Town,
  storey: number,
  plot: PlotId,
  side: Side,
): WallKind | null => {
  const next = grid.plots[plot].beside[side];
  const beside = isSquare(town, next, storey);

  if (isSquare(town, plot, storey)) {
    return !beside ? "outer" : isJoined(town, plot, next, storey) ? null : "party";
  }

  const isShut =
    beside || isUnder(town, next, storey) || (storey === inWater && isLand(town, next));

  return isUnder(town, plot, storey) && !isShut ? "arch" : null;
};

/** The ends of one face of a wall. */
export type FaceEnds = readonly [Vec2, Vec2];

/** Where a wall's faces run once it's given a thickness, meeting whatever joins it at each end. */
export type WallLines = {
  /** The face `out` from the line over a plot's side: outside the plot, or inside it for a negative `out`. */
  readonly face: (plot: PlotId, side: Side, out: number) => FaceEnds;
};

/** A corner this many times further out than its walls are thick is blunted. */
const sharpest = 2.6;

/**
 * Gives every wall at a storey its thickness. Walls meet at any angle, three
 * or five at a time, so each corner is where the faces either side of it
 * cross: nothing overlaps, and no gap shows however the plots lie.
 */
export const wallLines = (grid: TownGrid, town: Town, storey: number): WallLines => {
  /** The points each point has a wall to, in order round it. */
  const joined = new Map<number, number[]>();
  const angle = (from: number, to: number) =>
    Math.atan2(grid.points[to].z - grid.points[from].z, grid.points[to].x - grid.points[from].x);

  for (const { id, corners } of grid.plots) {
    for (const side of sides) {
      if (wallOver(grid, town, storey, id, side) !== null) {
        const [from, to] = [corners[side], corners[(side + 1) % 4]];

        for (const [a, b] of [
          [from, to],
          [to, from],
        ]) {
          const known = joined.get(a) ?? [];

          if (!known.includes(b)) {
            joined.set(a, [...known, b]);
          }
        }
      }
    }
  }

  for (const [point, others] of joined) {
    others.sort((a, b) => angle(point, a) - angle(point, b));
  }

  const wayTo = (from: number, to: number): Vec2 => {
    const [a, b] = [grid.points[from], grid.points[to]];
    const length = Math.hypot(b.x - a.x, b.z - a.z);

    return { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
  };

  /** The corner between the wall from `point` to `other` and the next one round, on its left (1) or right (-1). */
  const cornerBy = (point: number, other: number, turn: 1 | -1, out: number): Vec2 => {
    const at = grid.points[point];
    const others = joined.get(point) ?? [other];
    const next = others[(others.indexOf(other) + turn + others.length) % others.length];
    const [own, met] = [wayTo(point, other), wayTo(point, next)];
    const ownSide = { x: -own.z * turn, z: own.x * turn };
    const metSide = { x: met.z * turn, z: -met.x * turn };
    const sum = { x: ownSide.x + metSide.x, z: ownSide.z + metSide.z };
    const share = sum.x * ownSide.x + sum.z * ownSide.z;

    // The same wall come back to, or one doubled right back on it: square it off.
    if (share < 0.05) {
      return { x: at.x + ownSide.x * out, z: at.z + ownSide.z * out };
    }

    const reach = Math.min(out / share, (out * sharpest) / Math.hypot(sum.x, sum.z));

    return { x: at.x + sum.x * reach, z: at.z + sum.z * reach };
  };

  return {
    face: (plot, side, out) => {
      const { corners } = grid.plots[plot];
      const [from, to] = [corners[side], corners[(side + 1) % 4]];
      // A plot's sides go anticlockwise, so outside is on the right setting off, and on the left coming back.
      const outside = out >= 0 ? 1 : -1;
      const far = Math.abs(out);

      return [
        cornerBy(from, to, outside === 1 ? -1 : 1, far),
        cornerBy(to, from, outside === 1 ? 1 : -1, far),
      ];
    },
  };
};

/** The length of a plot's side. */
export const sideLength = (grid: TownGrid, plot: PlotId, side: Side): number => {
  const [from, to] = sideEnds(grid, plot, side);

  return Math.hypot(to.x - from.x, to.z - from.z);
};
