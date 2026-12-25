import { pathLength } from "../geometry/polyline";
import {
  type BuildPlan,
  emptyPlan,
  type Opening,
  type Wall,
  type WallNode,
} from "../plan/buildPlan";
import { doorwaysOf } from "./doorways";
import { drumArc, drumOf } from "./drums";
import { type PlotId, type Side, sideEnds, sides, type TownGrid } from "./grid/townGrid";
import { isJoined, lookAt, type Town } from "./town";

/** The id of the straight wall over a plot's side, the same from either side of it. */
const wallIdOf = (grid: TownGrid, plot: PlotId, side: Side): string => {
  const beside = grid.plots[plot].beside[side];

  return beside !== null && beside < plot
    ? `plot ${beside}:${grid.plots[beside].beside.indexOf(plot)}`
    : `plot ${plot}:${side}`;
};

/** The id of the part of a drum's wall over a plot's side. A drum shares its walls with nobody. */
const arcIdOf = (plot: PlotId, side: Side): string => `drum ${plot}:${side}`;

/** The wall the building on `plot` has over one of its sides, or `null` where nothing's built. */
const wallAt = (grid: TownGrid, town: Town, plot: PlotId | null, side: Side): string | null => {
  const look = lookAt(town, plot, 0);

  return plot === null || look === null
    ? null
    : look.round
      ? arcIdOf(plot, side)
      : wallIdOf(grid, plot, side);
};

/**
 * The walls and doors a town has on one `storey`, as a plan: everything
 * critters walk round and through, and furniture has to fit between. Only the
 * ground has doors; every other floor is gone up to from the one below.
 */
export const floorPlanOf = (grid: TownGrid, town: Town, storey = 0): BuildPlan => {
  if (Object.keys(town.blocks).length === 0) {
    return emptyPlan;
  }

  const nodes: Record<string, WallNode> = {};
  const walls: Record<string, Wall> = {};
  const wall = (id: string, from: string, to: string, path: Wall["path"]) => {
    nodes[from] = { id: from, at: path[0] };
    nodes[to] = { id: to, at: path[path.length - 1] };
    walls[id] ??= { id, from, to, path };
  };

  for (const { id: plot, corners, beside } of grid.plots) {
    const look = lookAt(town, plot, storey);

    for (const side of sides) {
      const next = (side + 1) % 4;

      if (look?.round === true) {
        wall(
          arcIdOf(plot, side),
          `drum corner ${plot}:${side}`,
          `drum corner ${plot}:${next}`,
          drumArc(grid, plot, side, drumOf(grid, town, plot, storey)),
        );
      } else if (look !== null && !isJoined(town, plot, beside[side], storey)) {
        wall(
          wallIdOf(grid, plot, side),
          `plot corner ${corners[side]}`,
          `plot corner ${corners[next]}`,
          sideEnds(grid, plot, side),
        );
      }
    }
  }

  // A doorway between a tower and a house goes through both of their walls.
  const doorways = storey === 0 ? doorwaysOf(grid, town) : [];
  const openings = doorways.flatMap(({ plot, side }): Opening[] => {
    const beside = grid.plots[plot].beside[side];
    const back = beside === null ? side : (grid.plots[beside].beside.indexOf(plot) as Side);
    const through = new Set(
      [wallAt(grid, town, plot, side), wallAt(grid, town, beside, back)].filter(
        (id) => id !== null,
      ),
    );

    return [...through].map((id) => {
      const { path } = walls[id];

      return {
        id: `door ${id}`,
        wall: id,
        kind: "door",
        // Straight out from the plot's middle, which on a drum isn't quite halfway along.
        offset:
          path.length === 2
            ? pathLength(path) / 2
            : pathLength(path.slice(0, (path.length + 1) / 2)),
      };
    });
  });

  return {
    ...emptyPlan,
    nodes,
    walls,
    openings: Object.fromEntries(openings.map((opening) => [opening.id, opening])),
  };
};
