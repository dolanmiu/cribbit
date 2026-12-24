import type { Vec2 } from "../geometry/vec2";
import type { NavBlocker } from "../navigation/navBlockers";
import { meadowGrid } from "./grid/meadowGrid";
import { plotAt, sideEnds, sides, type TownGrid } from "./grid/townGrid";
import { isDry, type Town } from "./town";

/** The water's edge all round whatever critters can stand on, for them to keep back from. */
export const shoreOf = (grid: TownGrid, town: Town): NavBlocker[] => {
  return grid.plots
    .filter(({ id }) => isDry(town, id))
    .flatMap(({ id, beside }) =>
      sides
        .filter((side) => beside[side] !== null && !isDry(town, beside[side]))
        .map((side): NavBlocker => {
          const [from, to] = sideEnds(grid, id, side);

          return { from, to, shore: true };
        }),
    );
};

/** Whether a critter at `at` is in the water, and so has to swim. */
export const isAfloat = (town: Town, at: Vec2, grid: TownGrid = meadowGrid): boolean => {
  return !isDry(town, plotAt(grid, at)?.id ?? null);
};
