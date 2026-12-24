import { type Footprint, footprintOf, type PlacedFurniture } from "../furniture/footprint";
import { lerp, type Vec2 } from "../geometry/vec2";
import { doorwaysOf } from "../town/doorways";
import { meadowGrid } from "../town/grid/meadowGrid";
import { type Plot, plotAt, type PlotId } from "../town/grid/townGrid";
import { type HomePlan, isWalled } from "../town/homePlan";
import { isBuilt, isDry, isPaved, lookAt } from "../town/town";

/** The plots there's room to put something on, by what kind of ground each is. */
export type OpenPlots = {
  /** Land with nothing on it, away from doors and paths. */
  readonly lawn: readonly Plot[];
  /** Floor inside houses, for when there's no lawn to spare. */
  readonly rooms: readonly Plot[];
  /** Everywhere else a critter can stand: paths, doorsteps and under arches. */
  readonly ways: readonly Plot[];
  readonly sea: readonly Plot[];
};

/** Places spread over a piece of furniture, close enough together that it can't miss a plot it's on. */
const spreadOver = ({ minX, maxX, minZ, maxZ }: Footprint): Vec2[] => {
  const steps = (span: number) =>
    Array.from({ length: Math.ceil(span / 0.4) + 1 }, (_, step, all = Math.ceil(span / 0.4)) =>
      all === 0 ? 0 : step / all,
    );

  return steps(maxX - minX).flatMap((u) =>
    steps(maxZ - minZ).map((v) => ({
      x: lerp({ x: minX, z: 0 }, { x: maxX, z: 0 }, u).x,
      z: lerp({ x: 0, z: minZ }, { x: 0, z: maxZ }, v).z,
    })),
  );
};

/** The plots `furniture` stands on, any part of it. */
export const plotsUnder = (furniture: readonly PlacedFurniture[]): ReadonlySet<PlotId> => {
  return new Set(
    furniture.flatMap((piece) =>
      spreadOver(footprintOf(piece)).flatMap((at) => plotAt(meadowGrid, at)?.id ?? []),
    ),
  );
};

/** Sorts the meadow's plots by what could go on them, round what's built and what furniture is out. */
export const openPlots = (
  { town, drawn }: HomePlan,
  furniture: readonly PlacedFurniture[],
): OpenPlots => {
  const covered = plotsUnder(furniture);
  const doorsteps = new Set(
    doorwaysOf(meadowGrid, town).flatMap(({ plot, side }) => [
      plot,
      meadowGrid.plots[plot].beside[side],
    ]),
  );
  const free = meadowGrid.plots.filter(
    ({ id }) => isDry(town, id) && !covered.has(id) && !isWalled(drawn, id),
  );
  const isLawn = ({ id }: Plot) =>
    !isBuilt(town, id, 0) && !isBuilt(town, id, 1) && !isPaved(town, id) && !doorsteps.has(id);
  const isRoom = ({ id }: Plot) => lookAt(town, id, 0)?.round === false && !doorsteps.has(id);

  return {
    lawn: free.filter(isLawn),
    rooms: free.filter(isRoom),
    ways: free.filter((plot) => !isBuilt(town, plot.id, 0) && !isLawn(plot)),
    sea: meadowGrid.plots.filter(({ id }) => !isDry(town, id)),
  };
};
