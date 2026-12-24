import { distance, dot, type Vec2 } from "../geometry/vec2";
import { areasAt, groupsOf, openMeadow, type TownArea } from "./areas";
import { chanceOf } from "./grid/random";
import { outOf, type PlotId, type Side, sideEnds, sides, type TownGrid } from "./grid/townGrid";
import { isDry, isPaved, type Town } from "./town";

/** A door in the wall of the house on `plot`, over one of its sides. */
export type Doorway = { readonly plot: PlotId; readonly side: Side };

/** A side of a house a door could go in, and what it would open on to. */
type Way = Doorway & {
  readonly from: TownArea;
  readonly to: TownArea;
  readonly onto: PlotId;
  readonly worth: number;
};

/** Doors look towards the camera's first view of the meadow, all else being equal. */
const front: Vec2 = { x: Math.SQRT1_2, z: Math.SQRT1_2 };

/**
 * How good a place for a door a side is: somewhere to step out on to before a
 * drop into the sea, then facing front, then a longer wall. A little chance,
 * the same for everyone, settles the rest, so a row of houses isn't all alike.
 */
const worthOf = (grid: TownGrid, town: Town, plot: PlotId, side: Side, onto: PlotId): number => {
  const [from, to] = sideEnds(grid, plot, side);

  return (
    (isDry(town, onto) ? 4 : 0) +
    dot(outOf(grid, plot, side), front) +
    distance(from, to) * 0.2 +
    chanceOf(`door ${plot} ${side}`) * 0.25
  );
};

/** Every side where a house meets something else at ground level. */
const waysOut = (grid: TownGrid, town: Town, areas: readonly TownArea[]): Way[] => {
  const areaOf = new Map(areas.flatMap((area) => area.plots.map((plot) => [plot, area] as const)));

  return areas
    .filter(({ look }) => look !== null)
    .flatMap((from) =>
      from.plots.flatMap((plot) =>
        sides.flatMap((side) => {
          const onto = grid.plots[plot].beside[side];
          const to = onto === null ? undefined : areaOf.get(onto);

          return onto === null || to === undefined || to === from
            ? []
            : [{ plot, side, from, to, onto, worth: worthOf(grid, town, plot, side, onto) }];
        }),
      ),
    );
};

const best = (ways: readonly Way[]): Way | null => {
  return ways.reduce<Way | null>(
    (chosen, way) => (chosen === null || way.worth > chosen.worth ? way : chosen),
    null,
  );
};

/**
 * A door wherever a path comes up to a house, one for each house on each path.
 * Where the path ends is where it was leading, so that side comes first.
 */
const doorsOnPaths = (grid: TownGrid, town: Town, ways: readonly Way[]): Way[] => {
  const paved = grid.plots.map(({ id }) => id).filter((plot) => isPaved(town, plot));
  const pathOf = new Map(
    groupsOf(grid, paved, () => true).flatMap((path, index) =>
      path.map((plot) => [plot, index] as const),
    ),
  );
  const pavedBeside = (plot: PlotId) =>
    grid.plots[plot].beside.filter((next) => isPaved(town, next)).length;
  const byPath = new Map<string, Way[]>();

  for (const way of ways) {
    const path = pathOf.get(way.onto);

    if (way.to.look === null && path !== undefined) {
      const key = `${way.from.id} ${path}`;
      const worth = way.worth - pavedBeside(way.onto) * 3;

      byPath.set(key, [...(byPath.get(key) ?? []), { ...way, worth }]);
    }
  }

  return [...byPath.values()].flatMap((along) => best(along) ?? []);
};

/**
 * Where the doors go, so nobody ever has to say. A path brings a door to the
 * wall it reaches. Every house without one gets its own front door; a house or
 * a yard shut in by others is opened through a neighbour, so there's a way for
 * critters into everything that's built.
 */
export const doorwaysOf = (grid: TownGrid, town: Town): Doorway[] => {
  const areas = areasAt(grid, town);
  const outside = openMeadow(areas);
  const ways = waysOut(grid, town, areas);
  const doors = doorsOnPaths(grid, town, ways);
  // With every plot built on there's no outside, so everything opens on to the first house instead.
  const reached = new Set([(outside ?? areas[0]).id]);
  const spread = () => {
    for (let grew = true; grew;) {
      grew = false;

      for (const { from, to } of doors) {
        if (reached.has(from.id) !== reached.has(to.id)) {
          reached.add(from.id).add(to.id);
          grew = true;
        }
      }
    }
  };

  spread();

  // Front doors first, then one more way in at a time until nothing's shut away.
  for (const { id } of areas) {
    const door = best(ways.filter(({ from, to }) => from.id === id && to === outside));

    if (!reached.has(id) && door !== null) {
      doors.push(door);
      reached.add(id);
    }
  }

  for (;;) {
    spread();

    const next = best(ways.filter(({ from, to }) => reached.has(from.id) !== reached.has(to.id)));

    if (next === null) {
      return doors.map(({ plot, side }) => ({ plot, side }));
    }

    doors.push(next);
  }
};
