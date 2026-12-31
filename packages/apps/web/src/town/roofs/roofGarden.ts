import { chanceOf, lerp, type PlotId, type TownGrid, type Vec2 } from "@punktown/crib/ground";

import { townHabits } from "../look/paints";
import type { Sheets } from "../sheet/sheet";
import { bush, flowers, sapling } from "../trimmings/plants";

/** What comes up in a garden on a roof, commonest first, up to each share of the time. */
const grows = [
  { plant: flowers, upTo: 0.34 },
  { plant: bush, upTo: 0.66 },
  { plant: sapling, upTo: 0.86 },
] as const;

/** The four places to plant on a plot, in from its corners so the middle's left clear for a mast. */
export const plantingSpots = (grid: TownGrid, plot: PlotId): Vec2[] => {
  const { corners, middle } = grid.plots[plot];

  return corners.map((corner) => lerp(grid.points[corner], middle, 0.42));
};

/** Plants the flat top of a castle or a keep, on the plots that have been taken in hand. */
export const plantRoof = (
  sheets: Sheets,
  plot: PlotId,
  spots: readonly Vec2[],
  foot: number,
): void => {
  if (chanceOf(`roof garden ${plot}`) > townHabits.roofGardens) {
    return;
  }

  spots.forEach((spot, index) => {
    const chance = chanceOf(`planted ${plot} ${index}`);

    grows.find(({ upTo }) => chance <= upTo)?.plant(sheets, spot, foot);
  });
};
