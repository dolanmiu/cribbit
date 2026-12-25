import { type Footprint, footprintOf, type PlacedFurniture } from "../furniture/footprint";
import { lerp, type Vec2 } from "../geometry/vec2";
import { stairsOf } from "../stairs/stairs";
import { doorwaysOf } from "../town/doorways";
import { meadowGrid } from "../town/grid/meadowGrid";
import { type Plot, plotAt, type PlotId } from "../town/grid/townGrid";
import { type HomePlan, isWalled } from "../town/homePlan";
import { plotUnder, storeyOf } from "../town/storeys";
import { type Block, isBuilt, isDry, isPaved, lookAt, type Town } from "../town/town";

/** The plots there's room to put something on, by what kind of ground each is. */
export type OpenPlots = {
  /** Land with nothing on it, away from doors and paths. */
  readonly lawn: readonly Plot[];
  /** Floor inside houses with no stairs on it, for when there's no lawn to spare. */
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

/** The plots `furniture` on the ground stands on, any part of it. */
const plotsUnder = (furniture: readonly PlacedFurniture[]): ReadonlySet<PlotId> => {
  return new Set(
    furniture
      .filter((piece) => storeyOf(piece) === 0)
      .flatMap((piece) =>
        spreadOver(footprintOf(piece)).flatMap((at) => plotAt(meadowGrid, at)?.id ?? []),
      ),
  );
};

/**
 * What `furniture` stands on, any part of it: a plot of the ground, as its
 * storey 0, or the floor of a storey above. Whoever builds must leave it there.
 */
export const floorsUnder = (town: Town, furniture: readonly PlacedFurniture[]): Block[] => {
  return [
    ...[...plotsUnder(furniture)].map((plot) => ({ plot, storey: 0 })),
    ...furniture
      .filter((piece) => storeyOf(piece) > 0)
      .flatMap((piece) => {
        const storey = storeyOf(piece);
        const plots = spreadOver(footprintOf(piece)).flatMap(
          (at) => plotUnder(meadowGrid, town, at, storey) ?? [],
        );

        return [...new Set(plots)].map((plot) => ({ plot, storey }));
      }),
  ];
};

/** Sorts the meadow's plots by what could go on them, round what's built and what furniture is out. */
export const openPlots = (home: HomePlan, furniture: readonly PlacedFurniture[]): OpenPlots => {
  const { town, drawn } = home;
  const covered = plotsUnder(furniture);
  const stairs = new Set(
    stairsOf(home, furniture).flights.flatMap(({ plot, storey }) => (storey === 0 ? [plot] : [])),
  );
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
  const isRoom = ({ id }: Plot) =>
    lookAt(town, id, 0)?.round === false && !doorsteps.has(id) && !stairs.has(id);

  return {
    lawn: free.filter(isLawn),
    rooms: free.filter(isRoom),
    ways: free.filter((plot) => !isBuilt(town, plot.id, 0) && !isLawn(plot)),
    sea: meadowGrid.plots.filter(({ id }) => !isDry(town, id)),
  };
};
