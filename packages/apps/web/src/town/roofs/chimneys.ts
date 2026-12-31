import { chanceOf, lerp, type PlotId, type TownGrid } from "@punktown/crib/ground";

import { townColours, townHabits } from "../look/paints";
import { box, type Stand } from "../sheet/shapes";
import type { Sheets, Vec3 } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import { speaksFor } from "./roofCover";
import type { RoofPatch, RoofPlot } from "./roofLattice";
import { raiseVent } from "./vents";

/** How far a stack and its pots stand over the ridge beside it. */
const over = { stack: 0.24, pots: 0.39 } as const;

/** The plot of a roof its chimney stands on, if it has one: most do, but never a tower. */
export const chimneyPlot = ({ plots, spire, storey }: RoofPatch): PlotId | null => {
  const [first] = [...plots].sort((a, b) => a - b);

  return spire || chanceOf(`chimney ${storey} ${first}`) > 0.72
    ? null
    : plots.reduce((chosen, plot) =>
        chanceOf(`stack ${plot}`) > chanceOf(`stack ${chosen}`) ? plot : chosen,
      );
};

/** Whether what a roof has is only a vent, with no fire under it and so no smoke. */
export const isVent = (patch: RoofPatch): boolean =>
  chanceOf(`vent ${patch.storey} ${speaksFor(patch)}`) < townHabits.vents;

/** Which corner of its plot a chimney stands down towards. */
export const stackCorner = ({ corners }: RoofPlot): number => corners.indexOf(Math.min(...corners));

/** The foot of a chimney's stack on the ground's plan, partway down a slope of its roof. */
const stackOf = (grid: TownGrid, roof: RoofPlot, plot: PlotId) => {
  const { middle, corners: points } = grid.plots[plot];

  return lerp(middle, grid.points[points[stackCorner(roof)]], 0.42);
};

const eavesOf = ({ storey }: RoofPatch) => footOf(storey + 1) + townSize.roof.lift;

/** The top of a chimney's pots, where its smoke comes out. */
export const smokeFrom = (grid: TownGrid, patch: RoofPatch, roof: RoofPlot, plot: PlotId): Vec3 => {
  const { x, z } = stackOf(grid, roof, plot);

  return [x, eavesOf(patch) + roof.centre + over.pots, z];
};

/** A brick stack partway down a slope, or a vent, tall enough to clear the ridge. */
export const raiseChimney = (
  sheets: Sheets,
  grid: TownGrid,
  patch: RoofPatch,
  roof: RoofPlot,
  plot: PlotId,
): void => {
  const stand: Stand = {
    at: stackOf(grid, roof, plot),
    along: { x: 1, z: 0 },
    out: { x: 0, z: 1 },
  };
  const top = eavesOf(patch);
  const high = top + roof.centre + over.stack;
  const about = (size: number): [number, number] => [-size, size];

  if (isVent(patch)) {
    raiseVent(sheets, stand.at, top - 0.05, top + roof.centre + over.pots);

    return;
  }

  box(sheets, stand, {
    along: about(0.12),
    up: [top - 0.05, high],
    out: about(0.12),
    colour: townColours.chimney,
    stuff: "brick",
    without: ["bottom"],
  });
  box(sheets, stand, {
    along: about(0.15),
    up: [high, high + 0.05],
    out: about(0.15),
    colour: townColours.trim,
  });

  for (const shift of [-0.055, 0.055]) {
    box(sheets, stand, {
      along: [shift - 0.035, shift + 0.035],
      up: [high + 0.05, top + roof.centre + over.pots],
      out: about(0.035),
      colour: townColours.pots,
      without: ["bottom"],
    });
  }
};
