import type { PlacedFurniture } from "../furniture/footprint";
import { dot, type Vec2 } from "../geometry/vec2";
import { areasAt } from "../town/areas";
import { doorwaysOf } from "../town/doorways";
import { meadowGrid } from "../town/grid/meadowGrid";
import { chanceOf } from "../town/grid/random";
import { oppositeSide, outOf, type PlotId, type Side, type TownGrid } from "../town/grid/townGrid";
import { type HomePlan, isWalled } from "../town/homePlan";
import { plotUnder, type Spot, storeyOf } from "../town/storeys";
import { type BlockId, blockId, blockOf, type Town } from "../town/town";
import { type Flight, onFlight, sharesOf } from "./flight";
import { isInWay, isOnFlight, isOver } from "./flightGround";
import { doorAt, type FlightPlace, flightPlaces, isWalledAt, nearestTo } from "./flightPlaces";

/** The stairs a home has, which nobody ever has to ask for. */
export type Stairs = {
  readonly flights: readonly Flight[];
  /** The flight that leads up to a spot on an upper floor, or `null` on the ground or with no way up. */
  readonly upTo: (spot: Spot) => Flight | null;
  /** Whether critters can get to the floor a spot is on, as they always can to the ground. */
  readonly reach: (spot: Spot) => boolean;
};

/** Open ground, with nothing to go up to. */
export const noStairs: Stairs = {
  flights: [],
  upTo: () => null,
  reach: (spot) => storeyOf(spot) === 0,
};

/** Stairs go up against the walls furthest from the camera's first view, where they're seen and nothing's behind them. */
const back: Vec2 = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };

/** How near a doorway's middle steps can come, once they're too high to walk over, and leave it open. */
const doorRoom = 0.5;

/** The middle of every doorway, by the plots either side of it. */
const doorsBy = (grid: TownGrid, town: Town): ReadonlyMap<PlotId, readonly Vec2[]> => {
  const doors = new Map<PlotId, Vec2[]>();
  const add = (plot: PlotId | null, side: Side) => {
    if (plot !== null) {
      doors.set(plot, [...(doors.get(plot) ?? []), doorAt(grid, town, plot, side)]);
    }
  };

  for (const { plot, side } of doorwaysOf(grid, town)) {
    const beside = grid.plots[plot].beside[side];

    add(plot, side);
    add(
      beside,
      beside === null ? oppositeSide(side) : (grid.plots[beside].beside.indexOf(plot) as Side),
    );
  }

  return doors;
};

/**
 * How a flight sits with the ones below it: straight over the last is best, so
 * a tower has one stairwell, and beside it on the same plot leaves the least room.
 */
const besideOthers = (flight: Flight, chosen: readonly Flight[]): number => {
  if (chosen.some((below) => isOver(flight, below))) {
    return 1.5;
  }

  return chosen.some(
    ({ plot, storey }) => plot === flight.plot && Math.abs(storey - flight.storey) < 2,
  )
    ? -1.5
    : 0;
};

/**
 * How good a place a flight has: along a wall, and one that's far from the
 * camera; well placed for the flights below; and as long as can be. A little
 * chance settles the rest.
 */
const worthOf = (
  grid: TownGrid,
  town: Town,
  { flight, side }: FlightPlace,
  chosen: readonly Flight[],
): number => {
  const { plot, storey, run, hand, round } = flight;
  const walled = (each: number) => round !== null || isWalledAt(grid, town, plot, side, each);

  return (
    dot(outOf(grid, plot, side), back) +
    (walled(storey) ? 1 : 0) +
    (walled(storey + 1) ? 0.5 : 0) +
    besideOthers(flight, chosen) +
    run +
    chanceOf(`stairs ${plot} ${side} ${hand}`) * 0.2
  );
};

const raiseStairs = ({ town, drawn }: HomePlan, furniture: readonly PlacedFurniture[]): Stairs => {
  const grid = meadowGrid;
  const flights: Flight[] = [];
  const ways = new Map<BlockId, Flight>();

  if (Object.keys(town.blocks).length > 0) {
    const doors = doorsBy(grid, town);
    const isClear = (flight: Flight): boolean => {
      const steps = [...sharesOf(flight, 0.25, 1), 0.6].map((share) =>
        onFlight(flight, share * flight.run),
      );

      return (
        (flight.storey > 0 ||
          (doors.get(flight.plot) ?? []).every((door) => nearestTo(door, steps) >= doorRoom)) &&
        !flights.some((other) => isInWay(flight, other)) &&
        !furniture.some((piece) => isOnFlight(flight, piece))
      );
    };

    const top = Math.max(...Object.keys(town.blocks).map((id) => blockOf(id).storey));

    for (let storey = 1; storey <= top; storey += 1) {
      for (const { look, plots } of areasAt(grid, town, storey)) {
        const best =
          look === null
            ? undefined
            : plots
                .filter((plot) => storey === 1 || ways.has(blockId(plot, storey - 1)))
                .filter((plot) => !isWalled(drawn, plot))
                .flatMap((plot) => flightPlaces(grid, town, plot, storey - 1))
                .map((place) => ({ ...place, worth: worthOf(grid, town, place, flights) }))
                .sort((a, b) => b.worth - a.worth)
                .find(({ flight }) => isClear(flight));

        if (best !== undefined) {
          flights.push(best.flight);
          plots.forEach((plot) => ways.set(blockId(plot, storey), best.flight));
        }
      }
    }
  }

  const upTo = (spot: Spot): Flight | null => {
    const storey = storeyOf(spot);
    const plot = storey > 0 ? plotUnder(grid, town, spot, storey) : null;

    return plot === null ? null : (ways.get(blockId(plot, storey)) ?? null);
  };

  return { flights, upTo, reach: (spot) => storeyOf(spot) === 0 || upTo(spot) !== null };
};

/** The stairs last worked out for each town, with what they go round. */
const known = new WeakMap<
  Town,
  Pick<HomePlan, "drawn"> & {
    readonly furniture: readonly PlacedFurniture[];
    readonly stairs: Stairs;
  }
>();

/**
 * Where the stairs go in a home with `furniture` in it: one flight up to each
 * room on an upper floor from a room under it, so a house has a way up by
 * having a floor to go up to. They keep clear of doors, of each other and of
 * whatever's already standing, and a room with nowhere left for them has none.
 *
 * Everything that walks or is walked round asks for them, so the last answer
 * for a town is kept.
 */
export const stairsOf = (home: HomePlan, furniture: readonly PlacedFurniture[]): Stairs => {
  const { town, drawn } = home;
  const last = known.get(town);

  if (last?.furniture === furniture && last.drawn === drawn) {
    return last.stairs;
  }

  const stairs = raiseStairs(home, furniture);

  known.set(town, { drawn, furniture, stairs });

  return stairs;
};
