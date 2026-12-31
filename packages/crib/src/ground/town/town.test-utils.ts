import type { StoredBlock } from "@punktown/models";

import { distance, type Vec2 } from "../geometry/vec2";
import { emptyPlan } from "../plan/buildPlan";
import { meadowGrid } from "./grid/meadowGrid";
import type { PlotId } from "./grid/townGrid";
import type { HomePlan } from "./homePlan";
import { blockId, type Town } from "./town";

/** The front of the meadow, where tests build. */
const clearing: Vec2 = { x: -1, z: 6 };

/** Every plot, nearest the clearing first, for tests to build on without minding the grid. */
export const nearPlots: readonly PlotId[] = [...meadowGrid.plots]
  .sort((a, b) => distance(a.middle, clearing) - distance(b.middle, clearing))
  .map(({ id }) => id);

const marked = (plots: readonly PlotId[]) =>
  Object.fromEntries(plots.map((plot) => [plot, true as const]));

/**
 * A town with `heights` of blocks, all teal houses unless told otherwise, and
 * `paths` paved, on land all over unless `land` says where.
 */
export const townWith = (
  heights: Readonly<Record<PlotId, number | readonly StoredBlock[]>>,
  paths: readonly PlotId[] = [],
  land: readonly PlotId[] = nearPlots,
): Town => {
  return {
    land: marked(land),
    blocks: Object.fromEntries(
      Object.entries(heights).flatMap(([plot, storeys]) =>
        (typeof storeys === "number"
          ? Array.from({ length: storeys }, (): StoredBlock => "house teal")
          : storeys
        ).map((paint, storey) => [blockId(Number(plot), storey), paint]),
      ),
    ),
    paths: marked(paths),
  };
};

/** `town` with one block taken out, leaving whatever's over it standing on nothing. */
export const withoutBlock = (town: Town, plot: PlotId, storey: number): Town => {
  return {
    ...town,
    blocks: Object.fromEntries(
      Object.entries(town.blocks).filter(([id]) => id !== blockId(plot, storey)),
    ),
  };
};

/** A crib that's land from edge to edge, with nothing built on it. */
export const island: HomePlan = { town: townWith({}), drawn: emptyPlan };
