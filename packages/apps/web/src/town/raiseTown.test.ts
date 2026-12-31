import { describe, expect, it } from "vitest";

import { meadowGrid, type PlotId, type Town } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import type { Building } from "./raiseTown";
import {
  byId,
  countOf,
  first,
  heights,
  highest,
  houseOf,
  lowest,
  planOf,
  raisedOf,
  rowOf,
} from "./raiseTown.test-utils";
import type { FinishedSheets } from "./sheet/sheet";
import { footOf, townSize } from "./size";

describe("planTown", () => {
  it("is nothing but open sea until something's asked for", () => {
    const town = townWith({}, [], []);

    expect(planOf(town).every(({ raise }) => raise().built.length === 0)).toBe(true);
  });

  it("makes the same town the same way every time, on every screen", () => {
    const town = townWith({ [first]: 3, [nearPlots[5]]: ["keep stone", "keep stone"] });
    const keys = (buildings: readonly Building[]) => buildings.map(({ id, key }) => [id, key]);

    expect(keys(planOf(town))).toEqual(keys(planOf(structuredClone(town))));
    expect(houseOf(town).raise().arrays.brick.positions).toEqual(
      houseOf(town).raise().arrays.brick.positions,
    );
  });

  it("raises a house again only when something round it changes", () => {
    const town = townWith({ [first]: 1 });
    const far = nearPlots[nearPlots.length - 1];
    const keyWith = (blocks: Parameters<typeof townWith>[0]) => houseOf(townWith(blocks)).key;

    expect(keyWith({ [first]: 1, [far]: 1 })).toBe(houseOf(town).key);
    expect(keyWith({ [first]: 2 })).not.toBe(houseOf(town).key);
    expect(keyWith({ [first]: 1, [meadowGrid.plots[first].beside[0] as PlotId]: 1 })).not.toBe(
      houseOf(town).key,
    );
  });

  it("makes one house of blocks side by side, and two of blocks apart", () => {
    const housesIn = (...plots: PlotId[]) =>
      planOf(townWith(Object.fromEntries(plots.map((plot) => [plot, 1])))).filter(({ id }) =>
        id.startsWith("house "),
      ).length;

    expect(housesIn(...rowOf(3))).toBe(1);
    expect(housesIn(first, nearPlots[60])).toBe(2);
  });
});

describe("what a block turns into", () => {
  it("roofs whatever has nothing on it, higher the more there is under it", () => {
    const [low, tall] = [raisedOf("house teal"), raisedOf("house teal", "house teal")];

    expect(highest(low, "tiles")).toBeGreaterThan(footOf(1));
    expect(lowest(tall, "tiles")).toBeGreaterThan(footOf(1));
    expect(highest(tall, "tiles")).toBeGreaterThan(footOf(2));
  });

  it("builds the top of a house over a storey in timber, and one storey by itself in brick", () => {
    /** How much of a storey's wall, between its floor and its ceiling, is brick. */
    const brickIn = (sheets: FinishedSheets, storey: number) =>
      heights(sheets, "brick").filter(
        (y) => y > footOf(storey) + 0.1 && y < footOf(storey + 1) - 0.05,
      ).length;
    const [low, tall] = [raisedOf("house teal"), raisedOf("house teal", "house teal")];

    expect(brickIn(low, 0)).toBeGreaterThan(0);
    expect(brickIn(tall, 0)).toBeGreaterThan(0);
    expect(brickIn(tall, 1)).toBe(0);
    expect(countOf(tall, "plaster")).toBeGreaterThan(countOf(low, "plaster"));
  });

  it("gives castle walls and keeps a flat top to walk on, with battlements in place of tiles", () => {
    for (const shape of ["castle", "keep"] as const) {
      const sheets = raisedOf(`${shape} stone`);

      expect(countOf(sheets, "tiles")).toBe(0);
      expect(highest(sheets, "stone")).toBeGreaterThan(footOf(1));
    }
  });

  it("caps a tower with a point or a dome, over the roof of a house of the same height", () => {
    expect(highest(raisedOf("tower teal"), "tiles")).toBeGreaterThan(
      highest(raisedOf("house teal"), "tiles"),
    );
  });

  it("lifts windows up through steep and long roofs, somewhere in a town", () => {
    const plain = raisedOf("house teal", "house teal");
    const glassOver = (sheets: FinishedSheets, height: number) =>
      heights(sheets, "glass").filter((y) => y > height).length;
    const town = townWith(
      Object.fromEntries(nearPlots.filter((_, index) => index % 9 === 0).map((plot) => [plot, 3])),
    );
    const lifted = planOf(town).some(
      ({ raise }) => glassOver(raise(), footOf(3) + townSize.roof.lift) > 0,
    );

    expect(glassOver(plain, footOf(3))).toBe(0);
    expect(lifted).toBe(true);
  });

  it("puts something under whatever's built out in the air, down to the ground or the sea", () => {
    const [, out] = rowOf(2);
    const down = (land: readonly PlotId[]) => {
      const town = townWith({ [first]: 2 }, [], land);
      const sheets = planOf({
        ...town,
        blocks: { ...town.blocks, [`${out}:1`]: "house teal" },
      }).map(({ raise }) => raise());

      return Math.min(...sheets.flatMap((sheet) => heights(sheet, "stone")));
    };

    expect(down([first, out])).toBeLessThan(footOf(1) - 0.2);
    expect(down([first])).toBeLessThan(townSize.sea);
  });

  it("stands a house built out over the sea on arches in the water", () => {
    const sheets = houseOf(townWith({ [first]: 1 }, [], [])).raise();
    const piers = byId(townWith({ [first]: 1 }, [], []), "piers").raise();

    expect(Math.min(lowest(sheets, "stone"), lowest(piers, "stone"))).toBeLessThan(townSize.sea);
  });

  it("carries a path over the sea on a pier, and paves it on land", () => {
    const wet = byId(townWith({}, [first], []), "piers").raise();
    const dry = byId(townWith({}, [first], [first]), "land").raise();

    expect(wet.built).not.toHaveLength(0);
    expect(countOf(dry, "paving")).toBeGreaterThan(0);
  });
});

describe("a room as big as you like", () => {
  const { corners } = meadowGrid.plots[first];
  const round = meadowGrid.plots.filter((plot) => plot.corners.includes(corners[0]));

  it.each(["house poppy", "castle stone"] as const)(
    "raises a %s with no wall at all where its plots meet in the middle",
    (block) => {
      const hall = houseOf(
        townWith(Object.fromEntries(round.map(({ id }) => [id, [block, block]]))),
      ).raise();
      const { x, z } = meadowGrid.points[corners[0]];
      const { positions } = hall.arrays.cut;
      const nearest = Math.min(
        ...Array.from({ length: positions.length / 3 }, (_, at) =>
          Math.hypot(positions[at * 3] - x, positions[at * 3 + 2] - z),
        ),
      );

      expect(round.length).toBeGreaterThan(2);
      expect(hall.built).toHaveLength(round.length * 2);
      expect(nearest).toBeGreaterThan(townSize.wall * 2);
    },
  );
});

describe("what grows round a town", () => {
  const street = Object.fromEntries(
    nearPlots.filter((_, index) => index % 7 === 0).map((plot) => [plot, 2]),
  );
  const trimmed = (town: Town) => byId(town, "trimmings");
  const kindsIn = (town: Town) =>
    new Set(
      trimmed(town)
        .key.split(";")
        .map((each) => each.split(" ")[0]),
    );

  it("plants bushes and flowers along the feet of walls on grass, with a rain butt here and there, and nothing with no houses", () => {
    expect(kindsIn(townWith(street))).toEqual(new Set(["barrel", "bush", "flowers", "spires"]));
    expect(trimmed(townWith({})).key).toBe("");
  });

  it("stands pots out where it's paved, and nothing at all where the wall drops to the sea", () => {
    const [first, next] = rowOf(2);
    const paths = nearPlots.filter((plot) => !(plot in street));

    expect(kindsIn(townWith(street, paths)).has("pot")).toBe(true);
    expect(kindsIn(townWith(street, paths)).has("bush")).toBe(false);
    expect(trimmed(townWith({ [first]: 1, [next]: 1 }, [], [first, next])).key).toBe("");
  });

  it("smokes from some of the chimneys, each up over its roof", () => {
    const buildings = planOf(townWith(street));
    const smoking = buildings.flatMap((building) => building.smoking);

    expect(smoking.length).toBeGreaterThan(0);
    expect(smoking.length).toBeLessThan(Object.keys(street).length);
    expect(smoking.every(([, y]) => y > footOf(2))).toBe(true);
  });
});
