import { describe, expect, it } from "vitest";

import type { PlacedFurniture } from "../furniture/footprint";
import { closestOnPath } from "../geometry/polyline";
import { distance } from "../geometry/vec2";
import { emptyPlan } from "../plan/buildPlan";
import { doorwaysOf } from "../town/doorways";
import { meadowGrid } from "../town/grid/meadowGrid";
import type { PlotId } from "../town/grid/townGrid";
import { type HomePlan, standingPlan } from "../town/homePlan";
import { nearPlots, townWith, withoutBlock } from "../town/town.test-utils";
import { onFlight, wayOver } from "./flight";
import { isOnFlight } from "./flightGround";
import { stairsOf } from "./stairs";

const { plots } = meadowGrid;
const [plot] = nearPlots;
const beside = plots[plot].beside.find((next) => next !== null) as PlotId;

const homeWith = (blocks: Parameters<typeof townWith>[0]): HomePlan => ({
  town: townWith(blocks),
  drawn: emptyPlan,
});

const flightsIn = (home: HomePlan, furniture: readonly PlacedFurniture[] = []) =>
  stairsOf(home, furniture).flights;

/** The middle of a plot's floor, on `storey`. */
const upOn = (at: PlotId, storey: number) => ({ ...plots[at].middle, storey });

describe("stairsOf", () => {
  it("has a way up in any house with a floor to go up to, and none in one without", () => {
    expect(flightsIn(homeWith({}))).toEqual([]);
    expect(flightsIn(homeWith({ [plot]: 1 }))).toEqual([]);
    expect(flightsIn(homeWith({ [plot]: 2 }))).toMatchObject([{ plot, storey: 0 }]);
  });

  it("finds room for them on any plot, in a house or a tower", () => {
    const some = plots.filter(({ id }) => id % 9 === 0);

    for (const { id } of some) {
      expect(flightsIn(homeWith({ [id]: 3 }))).toHaveLength(2);
      expect(flightsIn(homeWith({ [id]: ["tower teal", "tower teal"] }))).toHaveLength(1);
    }
  });

  it("goes straight up the inside of a house, clear of its walls and its door", () => {
    const home = homeWith({ [plot]: 2 });
    const [flight] = flightsIn(home);
    const [door] = doorwaysOf(meadowGrid, home.town);
    const { walls, openings } = standingPlan(home);
    const [{ wall }] = Object.values(openings);

    expect(door.plot).toBe(plot);
    expect(flight.round).toBeNull();

    for (const { path } of Object.values(walls)) {
      for (const at of wayOver(flight, 0, 1)) {
        expect(closestOnPath(path, at).distance).toBeGreaterThan(0.2);
      }
    }

    expect(
      closestOnPath(walls[wall].path, onFlight(flight, flight.run / 2)).distance,
    ).toBeGreaterThan(0.4);
  });

  it("winds up round the wall of a tower", () => {
    const [flight] = flightsIn(homeWith({ [plot]: ["keep teal", "keep teal"] }));
    const { middle } = plots[plot];
    const out = wayOver(flight, 0, 1).map((at) => distance(at, middle));

    expect(flight.round).toEqual(middle);
    expect(Math.max(...out) - Math.min(...out)).toBeCloseTo(0);
  });

  it("puts each flight of a tall house straight over the last", () => {
    const [first, second, third] = flightsIn(homeWith({ [plot]: 4 }));

    expect([first, second, third].map(({ storey }) => storey)).toEqual([0, 1, 2]);
    expect(distance(first.foot, second.foot)).toBeCloseTo(0);
    expect(distance(second.foot, third.foot)).toBeCloseTo(0);
  });

  it("has one flight to a room however wide it is, and one to each house of a row", () => {
    const hall = homeWith({ [plot]: 2, [beside]: 2 });
    const row = homeWith({
      [plot]: ["house teal", "house teal"],
      [beside]: ["house poppy", "house poppy"],
    });

    expect(flightsIn(hall)).toHaveLength(1);
    expect(stairsOf(hall, []).upTo(upOn(beside, 1))).toEqual(flightsIn(hall)[0]);
    expect(new Set(flightsIn(row).map((flight) => flight.plot))).toEqual(new Set([plot, beside]));
  });

  it("goes round what's already standing, and up from nowhere once there's no room left", () => {
    const home = homeWith({ [plot]: 2 });
    const [first] = flightsIn(home);
    const shelf = {
      id: "shelf",
      kind: "bookshelf",
      at: onFlight(first, first.run / 2),
      rotation: 0,
    } as const;
    const moved = flightsIn(home, [shelf]);

    expect(isOnFlight(first, shelf)).toBe(true);
    expect(moved.some((flight) => isOnFlight(flight, shelf))).toBe(false);

    const { x, z } = plots[plot].middle;
    const full = [-0.4, 0, 0.4].flatMap((across) =>
      [-0.4, 0, 0.4].map((down): PlacedFurniture => {
        return {
          id: `${across} ${down}`,
          kind: "potted-plant",
          at: { x: x + across, z: z + down },
          rotation: 0,
        };
      }),
    );

    expect(flightsIn(home, full)).toEqual([]);
    expect(stairsOf(home, full).reach(upOn(plot, 1))).toBe(false);
    expect(stairsOf(home, full).reach(upOn(plot, 0))).toBe(true);
  });

  it("has no way up to a room over an arch, with no floor under it to go up from", () => {
    const arch = { town: withoutBlock(townWith({ [plot]: 2 }), plot, 0), drawn: emptyPlan };

    expect(flightsIn(arch)).toEqual([]);
    expect(stairsOf(arch, []).reach(upOn(plot, 1))).toBe(false);
  });
});
