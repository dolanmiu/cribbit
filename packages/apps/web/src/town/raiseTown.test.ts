import { describe, expect, it } from "vitest";

import { meadowGrid, type PlotId, type Side, sideEnds, type Town } from "@cribbit/crib/ground";
import { nearPlots, townWith } from "@cribbit/crib/testing/sampleTown";
import type { StoredBlock } from "@cribbit/models";

import { type Building, planTown } from "./raiseTown";
import type { FinishedSheets, Stuff } from "./sheet/sheet";
import { crownOf, footOf, townSize } from "./size";

const [first] = nearPlots;

const planOf = (town: Town) => planTown(meadowGrid, town);

const byId = (town: Town, id: string): Building => {
  const building = planOf(town).find((each) => each.id === id);

  if (building === undefined) {
    throw new Error(`No ${id}`);
  }

  return building;
};

const houseOf = (town: Town): Building =>
  planOf(town).find(({ id }) => id.startsWith("house ")) ?? byId(town, "house");

/** How high each corner of one stuff is. */
const heights = ({ arrays }: FinishedSheets, stuff: Stuff): number[] =>
  Array.from(arrays[stuff].positions).filter((_, index) => index % 3 === 1);

const countOf = ({ arrays }: FinishedSheets, stuff: Stuff): number =>
  arrays[stuff].indices.length / 3;

const highest = (sheets: FinishedSheets, stuff: Stuff) => Math.max(...heights(sheets, stuff));
const lowest = (sheets: FinishedSheets, stuff: Stuff) => Math.min(...heights(sheets, stuff));

/** A house as it's raised, `blocks` high on the first plot. */
const raisedOf = (...blocks: readonly StoredBlock[]) =>
  houseOf(townWith({ [first]: blocks })).raise();

/** The first plot and those next door to it on the shared side, in a row. */
const rowOf = (count: number): PlotId[] =>
  Array.from({ length: count - 1 }).reduce<PlotId[]>(
    (row) => {
      const [last, before] = [row[row.length - 1], row[row.length - 2]];
      const { beside } = meadowGrid.plots[last];
      const back = beside.indexOf(before ?? -1);

      return [...row, beside[back === -1 ? 0 : (back + 2) % 4] as PlotId];
    },
    [first],
  );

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

  it("brings a tower to a point, well over a house of the same height", () => {
    expect(highest(raisedOf("tower teal"), "tiles")).toBeGreaterThan(
      highest(raisedOf("house teal"), "tiles") + 0.3,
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

  it("plants bushes and flowers along the feet of walls on grass, and none with no houses", () => {
    expect(kindsIn(townWith(street))).toEqual(new Set(["bush", "flowers", "spires"]));
    expect(trimmed(townWith({})).key).toBe("");
  });

  it("stands pots out where it's paved, and nothing at all where the wall drops to the sea", () => {
    const [first, next] = rowOf(2);
    const paths = nearPlots.filter((plot) => !(plot in street));

    expect(kindsIn(townWith(street, paths)).has("pot")).toBe(true);
    expect(kindsIn(townWith(street, paths)).has("bush")).toBe(false);
    expect(trimmed(townWith({ [first]: 1, [next]: 1 }, [], [first, next])).key).toBe("");
  });

  it("says which way each wall looks, square or round, so the ones in the way can come down", () => {
    const { middle } = meadowGrid.plots[first];
    /** How far out from the middle of its plot each corner of a wall is, the way that wall looks. */
    const reaches = (blocks: readonly StoredBlock[]): number[] => {
      const { positions, outwards } = raisedOf(...blocks).arrays.brick;

      return Array.from({ length: outwards.length / 2 }, (_, corner) => corner)
        .filter((corner) => positions[corner * 3 + 1] < footOf(1))
        .map((corner) => {
          const [x, z] = [outwards[corner * 2], outwards[corner * 2 + 1]];
          const [across, along] = [positions[corner * 3], positions[corner * 3 + 2]];

          expect(Math.hypot(x, z)).toBeCloseTo(1, 5);

          return (across - middle.x) * x + (along - middle.z) * z;
        });
    };

    for (const blocks of [["house poppy"], ["tower poppy"]] as const) {
      const out = reaches(blocks);

      expect(out.length).toBeGreaterThan(0);
      expect(Math.min(...out)).toBeGreaterThan(0.3);
    }
  });

  it("closes the ends of a wall two houses share, so opening one leaves no slit by the other", () => {
    const [own, next] = rowOf(2);
    /** How many plain faces stand the whole height of the ground storey. */
    const ends = (town: Town): number => {
      const tall = heights(houseOf(town).raise(), "plain").map(
        (y) => Math.abs(y - (footOf(1) - townSize.sliver)) < 1e-5,
      );
      const low = heights(houseOf(town).raise(), "plain").map(
        (y) => Math.abs(y - (footOf(0) - townSize.sliver)) < 1e-5,
      );

      return Array.from({ length: tall.length / 4 }, (_, face) => face * 4).filter(
        (from) => low[from] && low[from + 1] && tall[from + 2] && tall[from + 3],
      ).length;
    };

    expect(ends(townWith({ [own]: ["house poppy"] }))).toBe(0);
    expect(ends(townWith({ [own]: ["house poppy"], [next]: ["house cream"] }))).toBeGreaterThan(1);
  });

  it("tops every ground floor wall right across, with a hole for whatever's in it", () => {
    const { cut } = raisedOf("house poppy").arrays;
    const at = (corner: number) => [cut.positions[corner * 3], cut.positions[corner * 3 + 2]];
    const faces = Array.from({ length: cut.positions.length / 12 }, (_, face) => face * 4);
    const area = (first: number) => {
      const [a, b, c, d] = [0, 1, 2, 3].map((corner) => at(first + corner));

      return Math.abs((c[0] - a[0]) * (d[1] - b[1]) - (d[0] - b[0]) * (c[1] - a[1])) / 2;
    };
    const { corners } = meadowGrid.plots[first];
    const round = corners.reduce((sum, corner, index) => {
      const [from, to] = [corner, corners[(index + 1) % 4]].map((each) => meadowGrid.points[each]);

      return sum + Math.hypot(to.x - from.x, to.z - from.z);
    }, 0);
    const holes = new Set(faces.map((face) => `${cut.uvs[face * 2]} ${cut.uvs[face * 2 + 1]}`));

    // As wide as its walls are thick, all the way round it, and no more or less at the corners.
    expect(faces.reduce((sum, face) => sum + area(face), 0)).toBeCloseTo(
      round * townSize.wall * 2,
      1,
    );
    // The whole of a wall, and the parts of it over a door.
    expect(holes).toContain("0 0");
    expect([...holes].some((hole) => hole.startsWith("0 0.9"))).toBe(true);
    expect(heights(raisedOf("house poppy"), "cut").every((y) => y === 0)).toBe(true);
  });

  it("leaves a ledge of every floor along the walls that stand to the top of a house", () => {
    const [, next] = rowOf(2);
    const poppy = (storeys: number) =>
      Array.from({ length: storeys }, () => "house poppy" as const);
    const { boards, cut } = houseOf(townWith({ [first]: poppy(1), [next]: poppy(3) })).raise()
      .arrays;
    const floors = new Set(
      Array.from(boards.positions)
        .filter((_, index) => index % 3 === 1)
        .map((y) => Number(y.toFixed(2))),
    );
    const { corners, beside, middle } = meadowGrid.plots[next];
    const shared = beside.indexOf(first);
    const [from, to] = [corners[shared], corners[(shared + 1) % 4]].map(
      (each) => meadowGrid.points[each],
    );
    /** How near each corner of the boards is to the middle of a place. */
    const nearest = ({ x, z }: { x: number; z: number }) =>
      Math.min(
        ...Array.from({ length: boards.positions.length / 3 }, (_, at) =>
          Math.hypot(boards.positions[at * 3] - x, boards.positions[at * 3 + 2] - z),
        ),
      );
    const crowns = Array.from({ length: cut.crowns.length / 3 }, (_, at) =>
      [0, 1, 2].map((part) => cut.crowns[at * 3 + part].toFixed(2)),
    );
    const [low, high] = [crownOf(1), crownOf(3)].map((crown) => crown.toFixed(2));

    expect(floors).toEqual(new Set([footOf(1), footOf(2)]));
    // Not in the middle of the room, nor where there's no wall under it to stand on.
    expect(nearest(middle)).toBeGreaterThan(0.2);
    expect(nearest({ x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 })).toBeGreaterThan(0.1);
    // The tall part comes down to the low one where they meet, and the low one stays as it is.
    expect(crowns).toContainEqual([low, low, low]);
    expect(crowns.some(([own, ...ends]) => own === high && ends.includes(low))).toBe(true);
    expect(crowns.some(([own, ...ends]) => own === low && ends.includes(high))).toBe(false);
  });

  it("closes a roof off from a taller house next door, for when that one's opened up", () => {
    const [, next] = rowOf(2);
    const [from, to] = sideEnds(
      meadowGrid,
      first,
      meadowGrid.plots[first].beside.indexOf(next) as Side,
    );
    const town = townWith({
      [first]: ["house poppy"],
      [next]: ["house cream", "house cream", "house cream"],
    });
    const low = planOf(town)
      .filter(({ id }) => id.startsWith("house "))
      .map(({ raise }) => raise())
      .find(({ built }) => built.some(({ plot }) => plot === first));
    const { positions } = low?.arrays.brick ?? { positions: [] };
    const ridge = Array.from({ length: positions.length / 3 }, (_, at) => at * 3)
      .filter(
        (at) =>
          Math.hypot(positions[at] - (from.x + to.x) / 2, positions[at + 2] - (from.z + to.z) / 2) <
          0.02,
      )
      .map((at) => positions[at + 1]);

    // Brick between them right up to its ridge, or there'd be the backs of its tiles to see.
    expect(Math.max(...ridge)).toBeGreaterThan(footOf(1) + townSize.roof.lift);
  });

  it("smokes from some of the chimneys, each up over its roof", () => {
    const buildings = planOf(townWith(street));
    const smoking = buildings.flatMap((building) => building.smoking);

    expect(smoking.length).toBeGreaterThan(0);
    expect(smoking.length).toBeLessThan(Object.keys(street).length);
    expect(smoking.every(([, y]) => y > footOf(2))).toBe(true);
  });
});
