import { describe, expect, it } from "vitest";

import type { PlacedFurniture } from "../furniture/footprint";
import { findPath } from "../navigation/findPath";
import { emptyPlan } from "../plan/buildPlan";
import { meadowGrid } from "../town/grid/meadowGrid";
import { plotAt, type PlotId } from "../town/grid/townGrid";
import { bareHome, type HomePlan } from "../town/homePlan";
import { isAfloat } from "../town/shore";
import { island, nearPlots, townWith } from "../town/town.test-utils";
import { cribFloors, meadowGrounds } from "../walking/meadowGrounds";
import { type Yard, yardOf } from "./yard";

const homeWith = (...town: Parameters<typeof townWith>): HomePlan => ({
  town: townWith(...town),
  drawn: emptyPlan,
});

const plotOf = (at: { x: number; z: number }): PlotId => plotAt(meadowGrid, at)?.id ?? -1;

/** The plot each of the household's things is on, by name. */
const plotsOf = ({ desks, taskBoard, outTray, garden, stations, breaks }: Yard) =>
  new Map<string, PlotId>([
    ...desks.map(({ spot }, slot) => [`desk ${slot}`, plotOf(spot)] as const),
    ...[taskBoard, outTray].flatMap((fitting, index) =>
      fitting === null ? [] : [[index === 0 ? "board" : "tray", plotOf(fitting.stand)] as const],
    ),
    ...(garden === null ? [] : [["garden", plotOf(garden)] as const]),
    ...Object.entries(stations).map(([kind, { stand }]) => [kind, plotOf(stand)] as const),
    ...Object.entries(breaks).map(([need, { seats }]) => [need, plotOf(seats[0].at)] as const),
  ]);

describe("yardOf", () => {
  it("puts nothing out on the open sea, where everyone swims", () => {
    const yard = yardOf(bareHome, [], 3);

    expect(yard).toMatchObject({ taskBoard: null, outTray: null, garden: null, trees: [] });
    expect(yard.stations).toEqual({});
    expect(yard.breaks).toEqual({});
    expect(yard.desks.map(({ standing }) => standing)).toEqual([false, false, false]);
    expect(new Set(yard.desks.map(({ spot }) => plotOf(spot))).size).toBe(3);

    for (const spot of [...yard.meeting, ...yard.resting]) {
      expect(isAfloat(bareHome.town, spot)).toBe(true);
    }
  });

  it("brings the first desk ashore with the first bit of land, and the rest as there's room", () => {
    const [first, ...others] = nearPlots;
    const one = yardOf(homeWith({}, [], [first]), [], 3);
    const many = yardOf(homeWith({}, [], [first, ...others.slice(0, 11)]), [], 3);

    expect(one.desks.map(({ standing }) => standing)).toEqual([true, false, false]);
    expect(plotOf(one.desks[0].spot)).toBe(first);
    expect(many.desks.every(({ standing }) => standing)).toBe(true);
    expect(many.taskBoard).not.toBeNull();
    expect(many.garden).not.toBeNull();
  });

  it("gives everything a plot of its own on dry land, and leaves some to walk on", () => {
    const yard = yardOf(island, [], 6);
    const plots = [...plotsOf(yard).values()];

    expect(plots).toHaveLength(6 + 12);
    expect(new Set(plots).size).toBe(plots.length);
    expect(yard.resting.length).toBeGreaterThan(20);
  });

  it("keeps the garden, which is wider than a plot, from beside a house", () => {
    const { garden } = yardOf(island, [], 3);
    const at = plotOf(garden ?? { x: 0, z: 0 });
    const [next] = meadowGrid.plots[at].beside;
    const home = homeWith({ [next ?? at]: 1 });
    const moved = plotOf(yardOf(home, [], 3).garden ?? { x: 0, z: 0 });

    expect(next).not.toBeNull();
    expect(moved).not.toBe(at);
    expect(meadowGrid.plots[moved].beside).not.toContain(next);
  });

  it("moves whatever's in the way of a new house, and hardly anything for one elsewhere", () => {
    const before = plotsOf(yardOf(island, [], 3));
    const movedBy = (plot: PlotId) => {
      const after = plotsOf(yardOf(homeWith({ [plot]: 1 }), [], 3));

      return [...before].filter(([thing, at]) => after.get(thing) !== at).map(([thing]) => thing);
    };
    const used = new Set(before.values());
    const elsewhere = nearPlots.filter((plot, index) => !used.has(plot) && index % 6 === 0);
    const moved = elsewhere.flatMap(movedBy);

    expect(movedBy(before.get("desk 1") ?? 0)).toContain("desk 1");
    expect(moved.length / elsewhere.length).toBeLessThan(0.5);
  });

  it("keeps clear of furniture and paths", () => {
    const taken = plotsOf(yardOf(island, [], 3)).get("board") ?? 0;
    const bed: PlacedFurniture = {
      id: "bed",
      kind: "bed",
      at: meadowGrid.plots[taken].middle,
      rotation: 0,
    };

    expect([...plotsOf(yardOf(island, [bed], 3)).values()]).not.toContain(taken);
    expect([...plotsOf(yardOf(homeWith({}, [taken]), [], 3)).values()]).not.toContain(taken);
  });

  it("moves desks indoors once every bit of land is built on", () => {
    const plots = nearPlots.slice(0, 12);
    const packed = homeWith(Object.fromEntries(plots.map((plot) => [plot, 1])), [], plots);

    expect(yardOf(packed, [], 2).desks.every(({ standing }) => standing)).toBe(true);
  });

  it("lets a critter get to all of it from anywhere, swimming between islands", () => {
    const west = [...nearPlots].sort(
      (a, b) => meadowGrid.plots[a].middle.x - meadowGrid.plots[b].middle.x,
    );
    const home = homeWith({}, [], [...west.slice(0, 20), ...west.slice(-20)]);
    const yard = yardOf(home, [], 4);
    const blockers = cribFloors(home, [], yard).blockers[0];

    for (const { spot } of yard.desks) {
      expect(findPath(blockers, meadowGrounds, yard.resting[0], spot)).not.toBeNull();
    }
  });
});
