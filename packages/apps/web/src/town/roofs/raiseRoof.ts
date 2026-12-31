import {
  lerp,
  lookAt,
  type PlotId,
  type Side,
  sideEnds,
  sides,
  type TownGrid,
} from "@punktown/crib/ground";

import { paintLooks } from "../look/paints";
import type { Sheets, Vec3 } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import type { Site } from "../walls/raiseWalls";
import { sideLength } from "../walls/wallLines";
import { dormerGap, dormerOver, raiseDormer } from "./dormers";
import { partyGable, raiseGable } from "./gables";
import { hangOver } from "./hangOver";
import { overgrow } from "./overgrowth";
import { coverOf, isLiving, type RoofCover } from "./roofCover";
import type { RoofPatch, RoofPlot } from "./roofLattice";
import { layPanels } from "./solarPanels";
import { slope } from "./tiles";

const { over, lift } = townSize.roof;

/** The tiles over one plot: each quarter folded along whichever way it bends. */
const tilePlot = (
  sheets: Sheets,
  grid: TownGrid,
  plot: PlotId,
  { corners, middles, centre }: RoofPlot,
  top: number,
  cover: RoofCover,
): void => {
  const { corners: points, middle } = grid.plots[plot];
  const peak: Vec3 = [middle.x, top + centre, middle.z];
  const middleOf = (side: Side): Vec3 => {
    const at = lerp(...sideEnds(grid, plot, side), 0.5);

    return [at.x, top + middles[side], at.z];
  };

  for (const side of sides) {
    const before = ((side + 3) % 4) as Side;
    const at = grid.points[points[side]];
    const corner: Vec3 = [at.x, top + corners[side], at.z];
    const [next, last] = [middleOf(side), middleOf(before)];

    if (Math.abs(corners[side] - centre) >= Math.abs(middles[side] - middles[before])) {
      slope(sheets, [corner, next, peak], cover);
      slope(sheets, [corner, peak, last], cover);
    } else {
      slope(sheets, [corner, next, last], cover);
      slope(sheets, [next, peak, last], cover);
    }
  }
};

/** Puts the roof on one block: tiles over it, an overhang along each open edge, and any gables and dormers. */
export const raiseRoof = (
  sheets: Sheets,
  site: Site,
  patch: RoofPatch,
  roof: ReadonlyMap<PlotId, RoofPlot>,
  plot: PlotId,
): void => {
  const { grid, town } = site;
  const look = lookAt(town, plot, patch.storey);
  const own = roof.get(plot);

  if (look === null || own === undefined) {
    return;
  }

  const top = footOf(patch.storey + 1) + lift;
  const cover = coverOf(patch, paintLooks[look.paint].roof);

  // It hangs as far over a wall that juts out as over any other.
  const hangs = over + (site.isTimbered({ plot, storey: patch.storey }) ? townSize.timber.juts : 0);

  tilePlot(sheets, grid, plot, own, top, cover);
  layPanels(sheets, grid, patch, own, plot);

  for (const side of sides) {
    const dormer = dormerOver(grid, patch, own, plot, side);

    if (own.edges[side] === "eave") {
      const gap = dormer === null ? null : dormerGap(sideLength(grid, plot, side), dormer);

      hangOver(sheets, { grid, roof, plot, side, top, over: hangs, cover, gap });

      if (isLiving(patch)) {
        overgrow(sheets, grid, { plot, side }, { top, over: hangs, gap });
      }
    }

    if (dormer !== null) {
      raiseDormer(sheets, site, patch, own, { plot, side }, dormer);
    }

    if (own.edges[side] === "wall") {
      partyGable(sheets, site, patch, own, plot, side);
    }

    if (own.gables[side] && own.middles[side] > 0) {
      raiseGable(sheets, site, patch, plot, side, own.middles[side]);
    }
  }
};
