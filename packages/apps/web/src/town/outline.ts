import { type PlotId, type Side, sideEnds, type TownGrid } from "@punktown/crib/ground";

/** One side of one plot, as part of an outline. */
export type PlotSide = { readonly plot: PlotId; readonly side: Side };

const turned = (side: Side, by: number): Side => ((side + by + 4) % 4) as Side;

/**
 * The next side along the outline of a group of plots, going anticlockwise
 * (`by` 1) or back the other way (-1): round the plot's own corner, or on into
 * the plot next door where the group carries on.
 */
export const alongOutline = (
  grid: TownGrid,
  isIn: (plot: PlotId) => boolean,
  { plot, side }: PlotSide,
  by: 1 | -1,
): PlotSide => {
  let at: PlotSide = { plot, side: turned(side, by) };

  for (;;) {
    const beside: PlotId | null = grid.plots[at.plot].beside[at.side];

    if (beside === null || !isIn(beside)) {
      return at;
    }

    const shared = grid.plots[beside].beside.indexOf(at.plot) as Side;

    at = { plot: beside, side: turned(shared, by) };
  }
};

export const sideKey = ({ plot, side }: PlotSide): string => `${plot}/${side}`;

/**
 * How far round its outline each side of a group of plots starts, so courses
 * of brick run on from plot to plot without a seam.
 */
export const runsRound = (
  grid: TownGrid,
  plots: readonly PlotId[],
  isIn: (plot: PlotId) => boolean,
): ReadonlyMap<string, number> => {
  const runs = new Map<string, number>();

  for (const plot of plots) {
    for (const side of [0, 1, 2, 3] as const) {
      const beside = grid.plots[plot].beside[side];

      if (beside !== null && isIn(beside)) {
        continue;
      }

      let run = 0;

      for (
        let at: PlotSide = { plot, side };
        !runs.has(sideKey(at));
        at = alongOutline(grid, isIn, at, 1)
      ) {
        const [from, to] = sideEnds(grid, at.plot, at.side);

        runs.set(sideKey(at), run);
        run += Math.hypot(to.x - from.x, to.z - from.z);
      }
    }
  }

  return runs;
};
