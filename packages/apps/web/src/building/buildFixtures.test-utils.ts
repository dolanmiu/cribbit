import { type HomePlan, meadowGrid, type PlotId } from "@punktown/crib/ground";

import { landStorey } from "../town/land/raiseLand";
import { footOf } from "../town/size";
import type { Ray } from "./pick/prism";
import type { BuildPointer } from "./tools/buildState";

/** The line of sight straight down onto the middle of a plot, as if from right over it. */
export const over = (plot: PlotId): Ray => {
  const { x, z } = meadowGrid.plots[plot].middle;

  return { from: { x, y: 30, z }, way: { x: 0, y: -1, z: 0 } };
};

/** The line of sight level with a storey, coming at one side of a plot from outside it. */
export const facing = (plot: PlotId, side: number, storey: number): Ray => {
  const { middle, corners } = meadowGrid.plots[plot];
  const [a, b] = [corners[side], corners[(side + 1) % 4]].map(
    (corner) => meadowGrid.points[corner],
  );
  const face = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  const y = storey === landStorey ? -0.3 : (footOf(storey) + footOf(storey + 1)) / 2;
  const [x, z] = [middle.x - face.x, middle.z - face.z];
  const far = Math.hypot(x, z);

  return {
    from: { x: face.x - (x / far) * 0.1, y, z: face.z - (z / far) * 0.1 },
    way: { x: x / far, y: 0, z: z / far },
  };
};

/** The pointer over a plot, perhaps taking things away. */
export const pointerOver = (plot: PlotId, erasing = false): BuildPointer => ({
  ray: over(plot),
  erasing,
});

/** What's built, as plain lists that are easy to read in a test. */
export const contentsOf = ({ town }: HomePlan) => ({
  land: Object.keys(town.land).map(Number),
  blocks: town.blocks,
  paths: Object.keys(town.paths).map(Number),
});
