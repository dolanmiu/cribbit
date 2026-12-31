import {
  blockId,
  groupsOf,
  isBuilt,
  isJoined,
  lookAt,
  mostStoreys,
  type Town,
  type TownGrid,
} from "@punktown/crib/ground";

/**
 * Which blocks are framed in timber: the upstairs of a house wherever it comes
 * to its top, over a ground floor of brick or whatever else it's been built
 * on. The rooms joined on to it at the same height are framed along with it,
 * so a wall never changes halfway.
 */
export const timberedBlocks = (grid: TownGrid, town: Town): ReadonlySet<string> => {
  const upstairs = Array.from({ length: mostStoreys - 1 }, (_, index) => index + 1);

  return new Set(
    upstairs.flatMap((storey) => {
      const houses = grid.plots
        .map(({ id }) => id)
        .filter((plot) => lookAt(town, plot, storey)?.shape === "house");

      return groupsOf(grid, houses, (from, to) => isJoined(town, from, to, storey))
        .filter((plots) => plots.some((plot) => !isBuilt(town, plot, storey + 1)))
        .flatMap((plots) => plots.map((plot) => blockId(plot, storey)));
    }),
  );
};
