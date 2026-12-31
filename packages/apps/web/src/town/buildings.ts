import {
  groupsOf,
  heightOf,
  housesOf,
  isBuilt,
  type PlotId,
  type Town,
  type TownGrid,
} from "@punktown/crib/ground";

/** Plots drawn, and opened up to look in, as one. */
export type BuildingPlots = { readonly id: string; readonly plots: readonly PlotId[] };

/**
 * Everything that's built, parted into what's drawn as one: each house on the
 * ground with whatever's over it, and each stretch of upstairs with nothing
 * under it, held up over the street or the sea.
 */
export const buildingsOf = (grid: TownGrid, town: Town): BuildingPlots[] => {
  const aloft = grid.plots
    .map(({ id }) => id)
    .filter((plot) => heightOf(town, plot) > 0 && !isBuilt(town, plot, 0));

  return [
    ...housesOf(grid, town),
    ...groupsOf(grid, aloft, () => true).map((plots) => ({ id: `raised ${plots[0]}`, plots })),
  ];
};
