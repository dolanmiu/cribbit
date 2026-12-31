import {
  chanceOf,
  distance,
  groupsOf,
  heightOf,
  isBuilt,
  isJoined,
  lookAt,
  oppositeSide,
  outOf,
  type PlotId,
  type Side,
  sides,
  type Town,
  type TownGrid,
} from "@punktown/crib/ground";

import { townSize } from "../size";

/**
 * What a roof meets over one side of a plot: more of itself, the open air it
 * hangs over, a wall going on up that it leans against, or a neighbour's roof
 * it drains into.
 */
export type RoofEdge = "open" | "eave" | "wall" | "gutter";

/** One roof: touching blocks of one paint, at one height, with nothing on top. */
export type RoofPatch = {
  /** The storey its blocks are, whose walls it sits on. */
  readonly storey: number;
  readonly plots: readonly PlotId[];
  /** Whether it's a tower's, which comes to a point. */
  readonly spire: boolean;
};

/** How high a roof is over the top of its walls, at the nine places that shape it on each plot. */
export type RoofPlot = {
  readonly edges: readonly RoofEdge[];
  /** The sides that end in an upright gable rather than sloping away. */
  readonly gables: readonly boolean[];
  readonly corners: readonly number[];
  readonly middles: readonly number[];
  readonly centre: number;
};

/** The next highest thing over each plot's side, as the roof on it sees it. */
const edgeOver = (
  grid: TownGrid,
  town: Town,
  { storey, plots }: Pick<RoofPatch, "storey" | "plots">,
  plot: PlotId,
  side: Side,
): RoofEdge => {
  const beside = grid.plots[plot].beside[side];

  if (beside !== null && plots.includes(beside)) {
    return "open";
  }

  return isBuilt(town, beside, storey + 1)
    ? "wall"
    : isBuilt(town, beside, storey)
      ? "gutter"
      : "eave";
};

/** Storeys a house of one plot must stand clear of everything for to be a tower. */
const towerFrom = 2;

/** Every pitched roof the town needs: one wherever a block of house has nothing straight on top of it. */
export const roofPatches = (grid: TownGrid, town: Town): RoofPatch[] => {
  const topped = new Map<number, PlotId[]>();

  for (const { id } of grid.plots) {
    const height = heightOf(town, id);

    for (let storey = 0; storey < height; storey += 1) {
      if (lookAt(town, id, storey)?.shape === "house" && !isBuilt(town, id, storey + 1)) {
        topped.set(storey, [...(topped.get(storey) ?? []), id]);
      }
    }
  }

  return [...topped].flatMap(([storey, tops]) =>
    groupsOf(grid, tops, (from, to) => isJoined(town, from, to, storey)).map((plots) => ({
      storey,
      plots,
      spire:
        plots.length === 1 &&
        storey >= towerFrom &&
        sides.every((side) =>
          [storey, storey - 1].every((at) => !isBuilt(town, grid.plots[plots[0]].beside[side], at)),
        ),
    })),
  );
};

/**
 * Which sides end in a gable. A house one plot wide has one at each end it
 * comes to, so a row of them turns its gables to the street; anything wider
 * slopes in from every side.
 */
const gablesOf = (grid: TownGrid, plot: PlotId, edges: readonly RoofEdge[]): boolean[] => {
  const open = sides.filter((side) => edges[side] === "open" || edges[side] === "wall");

  if (open.length === 1) {
    const [inner] = open;

    return sides.map((side) => side === oppositeSide(inner));
  }

  if (open.length > 0) {
    return sides.map(() => false);
  }

  // On its own: across whichever way leaves both ends clear, then along the longer way.
  const { middle } = grid.plots[plot];
  const worth = (side: Side) =>
    [side, oppositeSide(side)].reduce(
      (sum, end) => {
        const beside = grid.plots[plot].beside[end];
        const reach = beside === null ? 0 : distance(middle, grid.plots[beside].middle);

        return sum + (edges[end] === "eave" ? 2 : 0) + reach * 0.4 + outOf(grid, plot, end).z ** 2;
      },
      chanceOf(`gable ${plot} ${side}`) * 1.2,
    );
  const ends: Side = worth(0) >= worth(1) ? 0 : 1;

  return sides.map((side) => side === ends || side === oppositeSide(ends));
};

/**
 * Shapes a roof. Nine places on each plot (its corners, the middle of each
 * side, and its centre) get a height by how many steps in from the roof's edge
 * they are, so ridges, hips and valleys fall out by themselves for a house of
 * any shape on any plots, much as marching cubes picks a piece for each corner.
 */
export const shapeRoof = (
  grid: TownGrid,
  town: Town,
  patch: RoofPatch,
): ReadonlyMap<PlotId, RoofPlot> => {
  const { plots, spire } = patch;
  const { rise, steps } = townSize.roof;
  const edges = new Map(
    plots.map((plot) => [plot, sides.map((side) => edgeOver(grid, town, patch, plot, side))]),
  );
  const gables = new Map(
    plots.map((plot) => [
      plot,
      spire ? sides.map(() => false) : gablesOf(grid, plot, edges.get(plot) ?? []),
    ]),
  );
  const cornerKey = (corner: number) => `corner ${corner}`;
  const middleKey = (plot: PlotId, side: Side) => {
    const { corners } = grid.plots[plot];
    const [a, b] = [corners[side], corners[(side + 1) % 4]];

    return `middle ${Math.min(a, b)}-${Math.max(a, b)}`;
  };
  const centreKey = (plot: PlotId) => `centre ${plot}`;

  /** The places round each quarter of each plot, which are all one step from each other. */
  const quarters = plots.flatMap((plot) =>
    sides.map((side) => [
      cornerKey(grid.plots[plot].corners[side]),
      middleKey(plot, side),
      centreKey(plot),
      middleKey(plot, ((side + 3) % 4) as Side),
    ]),
  );
  const stepsIn = new Map<string, number>();

  for (const plot of plots) {
    for (const side of sides) {
      const edge = edges.get(plot)?.[side];

      if (edge === "eave" || edge === "gutter") {
        const { corners } = grid.plots[plot];

        stepsIn.set(cornerKey(corners[side]), 0);
        stepsIn.set(cornerKey(corners[(side + 1) % 4]), 0);

        if (gables.get(plot)?.[side] !== true) {
          stepsIn.set(middleKey(plot, side), 0);
        }
      }
    }
  }

  for (let step = 0; step < steps; step += 1) {
    const edge = new Set(
      [...stepsIn].filter(([, reached]) => reached === step).map(([place]) => place),
    );

    for (const quarter of quarters) {
      if (quarter.some((place) => edge.has(place))) {
        for (const place of quarter) {
          if (!stepsIn.has(place)) {
            stepsIn.set(place, step + 1);
          }
        }
      }
    }
  }

  // Anything not reached is as high as roofs go, unless walls shut the roof in all round.
  const highest = stepsIn.size === 0 ? 0 : steps;
  const heightAt = (place: string) => (stepsIn.get(place) ?? highest) * rise;

  return new Map(
    plots.map((plot) => [
      plot,
      {
        edges: edges.get(plot) ?? [],
        gables: gables.get(plot) ?? [],
        corners: grid.plots[plot].corners.map((corner) => heightAt(cornerKey(corner))),
        middles: sides.map((side) => heightAt(middleKey(plot, side))),
        centre: spire ? townSize.roof.spire : heightAt(centreKey(plot)),
      },
    ]),
  );
};
