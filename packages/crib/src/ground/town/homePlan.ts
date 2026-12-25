import { closestOnPath } from "../geometry/polyline";
import { type BuildPlan, emptyPlan } from "../plan/buildPlan";
import { floorPlanOf } from "./floorPlan";
import { meadowGrid } from "./grid/meadowGrid";
import type { PlotId } from "./grid/townGrid";
import { emptyTown, type Town } from "./town";

/**
 * Everything the household has built, as it's kept: the town, and any walls
 * drawn by hand before building was by the block, which stand until they're
 * taken down.
 */
export type HomePlan = {
  readonly town: Town;
  readonly drawn: BuildPlan;
};

/** How near a wall drawn by hand can come to a plot's middle and leave it open. */
const wallRoom = 0.75;

/** Whether a wall drawn by hand runs over a plot, which leaves no room for anything else on it. */
export const isWalled = ({ walls }: BuildPlan, plot: PlotId): boolean => {
  const { middle } = meadowGrid.plots[plot];

  return Object.values(walls).some(({ path }) => closestOnPath(path, middle).distance < wallRoom);
};

export const bareHome: HomePlan = { town: emptyTown, drawn: emptyPlan };

/**
 * Every wall and door there is on one `storey`, whichever way it came to be
 * built. The walls drawn by hand were only ever on the ground.
 */
export const standingPlan = ({ town, drawn }: HomePlan, storey = 0): BuildPlan => {
  const raised = floorPlanOf(meadowGrid, town, storey);

  if (storey > 0) {
    return raised;
  }

  return {
    nodes: { ...drawn.nodes, ...raised.nodes },
    walls: { ...drawn.walls, ...raised.walls },
    openings: { ...drawn.openings, ...raised.openings },
    nextId: drawn.nextId,
  };
};
