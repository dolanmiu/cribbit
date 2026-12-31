import {
  isBuilt,
  isDry,
  isLand,
  isPaved,
  lerp,
  type Path,
  type PlotId,
  sideEnds,
  sides,
  type Town,
  type TownGrid,
  type Vec2,
} from "@punktown/crib/ground";

import { alongOutline, type PlotSide, sideKey } from "../outline";

/** One point of the water's edge, and the plot of land whose edge runs on from it. */
type ShorePoint = { readonly plot: PlotId; readonly at: Vec2 };

/** The whole way round one island, or round a lagoon in it, with the land on its left. */
export type Shoreline = readonly ShorePoint[];

/** How far along each side a free corner is rounded off from. */
const rounded = 0.42;

/** The corner from `a` to `b` by way of `corner`, as a short curve. */
const curveRound = (a: Vec2, corner: Vec2, b: Vec2): Path => {
  return [0, 0.25, 0.5, 0.75, 1].map((t) => lerp(lerp(a, corner, t), lerp(corner, b, t), t));
};

/**
 * Whether the corner at the start of a plot's side is worn round by the sea:
 * where nothing's built on it, and no pier or house comes up to it.
 */
const isWorn = (grid: TownGrid, town: Town, plot: PlotId, corner: number): boolean => {
  const { beside } = grid.plots[plot];

  return (
    !isBuilt(town, plot, 0) &&
    !isPaved(town, plot) &&
    ![corner, (corner + 3) % 4].some((side) => isDry(town, beside[side]))
  );
};

/** What the sea leaves of a plot of land, seen from above. */
export const landOutline = (grid: TownGrid, town: Town, plot: PlotId): Path => {
  const at = grid.plots[plot].corners.map((corner) => grid.points[corner]);

  return at.flatMap((corner, index) =>
    isWorn(grid, town, plot, index)
      ? curveRound(
          lerp(corner, at[(index + 3) % 4], rounded),
          corner,
          lerp(corner, at[(index + 1) % 4], rounded),
        )
      : [corner],
  );
};

/** Every stretch of water's edge the land has, each followed all the way round. */
export const shorelinesOf = (grid: TownGrid, town: Town): Shoreline[] => {
  const isIn = (plot: PlotId) => isLand(town, plot);
  const seen = new Set<string>();
  const shorelines: Shoreline[] = [];

  for (const { id, beside } of grid.plots) {
    for (const side of sides) {
      if (!isIn(id) || isLand(town, beside[side]) || seen.has(sideKey({ plot: id, side }))) {
        continue;
      }

      const points: ShorePoint[] = [];

      for (
        let at: PlotSide = { plot: id, side };
        !seen.has(sideKey(at));
        at = alongOutline(grid, isIn, at, 1)
      ) {
        const { plot } = at;
        const [from, to] = sideEnds(grid, plot, at.side);

        seen.add(sideKey(at));

        if (!isWorn(grid, town, plot, at.side)) {
          points.push({ plot, at: from });
        }

        // A worn corner is all drawn along with the side before it, which is this plot's own.
        if (isWorn(grid, town, plot, (at.side + 1) % 4)) {
          const [, beyond] = sideEnds(grid, plot, ((at.side + 1) % 4) as PlotSide["side"]);

          points.push(
            ...curveRound(lerp(to, from, rounded), to, lerp(to, beyond, rounded)).map((on) => ({
              plot,
              at: on,
            })),
          );
        }
      }

      shorelines.push(points);
    }
  }

  return shorelines;
};

/** A corner this many times further out than the edge is offset is blunted. */
const sharpest = 2;

/** A shoreline moved `out` over the water, or back on to the land for a negative `out`, point by point. */
export const movedOut = (shoreline: Shoreline, out: number): Path => {
  const outwards = shoreline.map(({ at }, index) => {
    const next = shoreline[(index + 1) % shoreline.length].at;
    const [x, z] = [next.x - at.x, next.z - at.z];
    const length = Math.hypot(x, z) || 1;

    return { x: z / length, z: -x / length };
  });

  return shoreline.map(({ at }, index) => {
    const own = outwards[index];
    const before = outwards[(index + shoreline.length - 1) % shoreline.length];
    const sum = { x: own.x + before.x, z: own.z + before.z };
    const most = sharpest / Math.max(Math.hypot(sum.x, sum.z), 1e-6);
    const by = out * Math.min(1 / Math.max(sum.x * own.x + sum.z * own.z, 1e-6), most);

    return { x: at.x + sum.x * by, z: at.z + sum.z * by };
  });
};
