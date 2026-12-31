import type { TownGrid } from "@punktown/crib/ground";

import type { PlotSide } from "../outline";
import type { Span } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";
import { townSize } from "../size";
import { trailOver } from "../trimmings/trailing";
import { standOn } from "../walls/raiseWalls";
import { sideLength } from "../walls/wallLines";

/** What grows on a roof of turf hanging over its eaves, clear of any window that comes up through them. */
export const overgrow = (
  sheets: Sheets,
  grid: TownGrid,
  { plot, side }: PlotSide,
  { top, over, gap }: { readonly top: number; readonly over: number; readonly gap: Span | null },
): void => {
  const length = sideLength(grid, plot, side);

  trailOver(sheets, standOn(grid, plot, side), {
    name: `eaves ${plot}/${side}`,
    along: [0, length],
    over: top - townSize.roof.drop,
    out: over,
    longest: 0.3,
    clear: gap === null ? [] : [[gap[0] * length, gap[1] * length]],
  });
};
