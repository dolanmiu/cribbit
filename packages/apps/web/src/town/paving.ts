import {
  drumOf,
  isBuilt,
  isLand,
  isPaved,
  lerp,
  lookAt,
  type Path,
  type PlotId,
  type Town,
  type TownGrid,
} from "@punktown/crib/ground";

/** How far along each side a path's free corners are rounded off from. */
const rounded = 0.4;

/** A corner from `a` to `b` by way of `corner`, as a short curve. */
const curveRound = (a: Path[number], corner: Path[number], b: Path[number]): Path => {
  return [0, 1 / 3, 2 / 3, 1].map((t) => lerp(lerp(a, corner, t), lerp(corner, b, t), t));
};

/**
 * The outline of the paving on each paved plot of land. It runs on into the paving,
 * and up to the houses, next to it, and is rounded off wherever a corner
 * sticks out into the grass.
 */
export const pavingOf = (grid: TownGrid, town: Town): Path[] => {
  const carriesOn = (plot: PlotId | null) => isPaved(town, plot) || isBuilt(town, plot, 0);

  return grid.plots
    .filter(({ id }) => isPaved(town, id) && isLand(town, id) && !isBuilt(town, id, 0))
    .map(({ corners, beside }) => {
      const at = corners.map((corner) => grid.points[corner]);

      return at.flatMap((corner, index) => {
        const before = (index + 3) % 4;

        return carriesOn(beside[index]) || carriesOn(beside[before])
          ? [corner]
          : curveRound(
              lerp(corner, at[before], rounded),
              corner,
              lerp(corner, at[(index + 1) % 4], rounded),
            );
      });
    });
};

/** How many sides the floor of a round tower has. */
const roundFloor = 20;

/** The floor of every plot with a house on the ground: all of it, or a tower's circle within it. */
export const floorsOf = (grid: TownGrid, town: Town): Path[] => {
  return grid.plots
    .filter(({ id }) => isBuilt(town, id, 0))
    .map(({ id, corners }) => {
      if (lookAt(town, id, 0)?.round !== true) {
        return corners.map((corner) => grid.points[corner]);
      }

      const { at, radius } = drumOf(grid, town, id, 0);

      return Array.from({ length: roundFloor }, (_, step) => {
        const turn = (step / roundFloor) * Math.PI * 2;

        return { x: at.x + Math.cos(turn) * radius, z: at.z + Math.sin(turn) * radius };
      });
    });
};
