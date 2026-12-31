import {
  isBuilt,
  isDry,
  isLand,
  isPaved,
  oppositeSide,
  type PlotId,
  type Side,
  sides,
  type Town,
  type TownGrid,
} from "@punktown/crib/ground";

import { townColours } from "../look/paints";
import { blob, box, type Stand } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";
import { townSize } from "../size";
import { handrail, railHigh } from "../trimmings/handrail";
import { flat, standOn } from "../walls/raiseWalls";
import { sideLength } from "../walls/wallLines";
import { landStorey } from "./raiseLand";

const deck = { top: 0.01, thick: 0.1 } as const;

/** Whether a path on `plot` is laid over the water, on posts. */
export const isPier = (town: Town, plot: PlotId | null): boolean => {
  return isPaved(town, plot) && !isLand(town, plot) && !isBuilt(town, plot, 0);
};

/** Where a pier that goes nowhere ends, which is left open to jump in from and climb out at. */
const openEnd = (grid: TownGrid, town: Town, plot: PlotId): Side | null => {
  const { beside } = grid.plots[plot];
  const joined = sides.filter((side) => isDry(town, beside[side]));

  return joined.length === 1 ? oppositeSide(joined[0]) : null;
};

const post = (sheets: Sheets, { at }: Pick<Stand, "at">, top: number): void => {
  box(
    sheets,
    { at, along: { x: 1, z: 0 }, out: { x: 0, z: 1 } },
    {
      along: [-0.06, 0.06],
      up: [townSize.seabed, top],
      out: [-0.06, 0.06],
      colour: townColours.piles,
      without: ["bottom"],
    },
  );
};

/** A path over the water: a deck of boards on posts, railed where there's a drop, with its far end left open. */
export const raisePiers = (sheets: Sheets, grid: TownGrid, town: Town): void => {
  for (const { id, corners, beside, middle } of grid.plots) {
    if (!isPier(town, id)) {
      continue;
    }

    const at = corners.map((corner) => grid.points[corner]);
    const end = openEnd(grid, town, id);
    const isRailed = (side: number) => !isDry(town, beside[side]) && side !== end;

    sheets.on({ plot: id, storey: landStorey }, middle, townSize.seabed);
    flat(sheets, at, deck.top, townColours.planks, 1, "boards");
    flat(sheets, at, deck.top - deck.thick, townColours.piles, -1);

    for (const side of sides) {
      const railed = isRailed(side) || isRailed((side + 3) % 4);

      post(sheets, { at: at[side] }, railed ? railHigh + 0.09 : deck.top - 0.02);

      if (railed) {
        blob(sheets, [at[side].x, railHigh + 0.12, at[side].z], 0.075, townColours.trim);
      }

      if (!isPier(town, beside[side])) {
        const stand = standOn(grid, id, side);

        box(sheets, stand, {
          along: [0, sideLength(grid, id, side)],
          up: [deck.top - deck.thick, deck.top - 0.002],
          out: [-0.02, 0.02],
          colour: townColours.piles,
          without: ["back", "bottom"],
        });

        if (isRailed(side)) {
          handrail(sheets, stand, sideLength(grid, id, side), 0);
        }
      }
    }
  }
};
