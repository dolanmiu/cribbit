import type { PlotId, TownGrid } from "./grid/townGrid";
import { isBuilt, isJoined, type Look, lookAt, type Town } from "./town";

/**
 * Plots that run into each other: touching blocks of one look, which are one
 * house, or, with none, land and sea under the open sky or under an arch.
 */
export type TownArea = {
  /** Named by its lowest plot, so a house keeps its name as it grows, unless it grows down past it. */
  readonly id: string;
  readonly look: Look | null;
  readonly plots: readonly PlotId[];
};

/** Gathers `plots` into groups, each reached from the next by neighbours `joined` lets it through to. */
export const groupsOf = (
  grid: TownGrid,
  plots: readonly PlotId[],
  joined: (from: PlotId, to: PlotId) => boolean,
): PlotId[][] => {
  const left = new Set(plots);

  return plots.flatMap((start) => {
    if (!left.delete(start)) {
      return [];
    }

    const group = [start];

    // The group grows as it's walked, so this reaches everything joined to the start.
    for (const plot of group) {
      for (const next of grid.plots[plot].beside) {
        if (next !== null && left.has(next) && joined(plot, next)) {
          left.delete(next);
          group.push(next);
        }
      }
    }

    return [group];
  });
};

/** Every house and stretch of open ground at one `storey`; the ground's own is 0. */
export const areasAt = (grid: TownGrid, town: Town, storey = 0): TownArea[] => {
  return groupsOf(
    grid,
    grid.plots.map(({ id }) => id),
    (from, to) =>
      isJoined(town, from, to, storey) ||
      (!isBuilt(town, from, storey) && !isBuilt(town, to, storey)),
  ).map((plots) => {
    const look = lookAt(town, plots[0], storey);

    return { id: `${look === null ? "ground" : "house"} ${plots[0]}`, look, plots };
  });
};

/** The houses standing on the ground, which are the rooms critters walk into. */
export const housesOf = (grid: TownGrid, town: Town): TownArea[] => {
  return areasAt(grid, town).filter(({ look }) => look !== null);
};

/**
 * The great outdoors, which every critter can get to, on foot or swimming: the
 * biggest stretch there is with nothing built on it. Any other is a yard shut
 * in by houses.
 */
export const openMeadow = (areas: readonly TownArea[]): TownArea | null => {
  return areas
    .filter(({ look }) => look === null)
    .reduce<TownArea | null>(
      (widest, area) =>
        widest === null || area.plots.length > widest.plots.length ? area : widest,
      null,
    );
};
