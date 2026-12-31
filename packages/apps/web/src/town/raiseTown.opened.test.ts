import { describe, expect, it } from "vitest";

import {
  emptyPlan,
  flightWidth,
  meadowGrid,
  type Side,
  sideEnds,
  stairsOf,
  type Town,
  wellFrom,
} from "@punktown/crib/ground";
import { townWith } from "@punktown/crib/testing/sampleTown";
import type { StoredBlock } from "@punktown/models";

import { planTown } from "./raiseTown";
import {
  cornersOf,
  countOf,
  first,
  heights,
  houseOf,
  planOf,
  raisedOf,
  rowOf,
} from "./raiseTown.test-utils";
import type { FinishedSheets } from "./sheet/sheet";
import { crownOf, footOf, townSize } from "./size";

describe("a house as it's opened up", () => {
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
    const { arrays, walls } = houseOf(townWith({ [first]: poppy(1), [next]: poppy(3) })).raise();
    const { boards } = arrays;
    /** How high each wall's cut at the back, and those it comes to either end, looking into the ground floor. */
    const crowns = walls.flatMap(({ crown, meets: [ground] }) =>
      ground === undefined ? [] : [[crown, ...ground.map((end) => end.crown)]],
    );
    /** The corners of the boards along its walls, rather than of the whole floors, which are no part of any. */
    const ledges = cornersOf(boards).filter(({ wall }) => walls[wall].meets.length > 0);
    const floors = new Set(ledges.map(({ y }) => Number(y.toFixed(2))));
    const { corners, beside, middle } = meadowGrid.plots[next];
    const shared = beside.indexOf(first);
    const [from, to] = [corners[shared], corners[(shared + 1) % 4]].map(
      (each) => meadowGrid.points[each],
    );
    /** How near any corner of a floor's is to a place. */
    const nearest = (storey: number, { x, z }: { x: number; z: number }) =>
      Math.min(
        ...ledges
          .filter((corner) => corner.storey === storey)
          .map((corner) => Math.hypot(corner.x - x, corner.z - z)),
      );
    const overOpening = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
    const [low, high] = [crownOf(1), crownOf(3)];

    expect(floors).toEqual(new Set([footOf(1), footOf(2)]));
    // Not in the middle of the room, nor on the first floor of a wall with none under it.
    expect(Math.min(nearest(1, middle), nearest(2, middle))).toBeGreaterThan(0.2);
    expect(nearest(1, overOpening)).toBeGreaterThan(0.1);
    expect(nearest(2, overOpening)).toBeLessThan(0.1);
    // The tall part comes down to the low one where they meet, and the low one stays as it is.
    expect(crowns).toContainEqual([low, low, low]);
    expect(crowns.some(([own, ...ends]) => own === high && ends.includes(low))).toBe(true);
    expect(crowns.some(([own, ...ends]) => own === low && ends.includes(high))).toBe(false);
  });

  it("lays every floor upstairs whole, over a well for the stairs that come up through it", () => {
    const town = townWith({ [first]: ["house poppy", "house poppy", "house poppy"] });
    const { flights } = stairsOf({ town, drawn: emptyPlan }, []);
    const plain = houseOf(town).raise();
    const house = planTown(meadowGrid, town, flights).find(({ id }) => id.startsWith("house "));
    const climbed = house?.raise() ?? plain;
    /** How much floor there is on a storey, but for what's left of it along the walls. */
    const areaOn = ({ arrays: { boards }, walls }: FinishedSheets, storey: number) => {
      const corners = cornersOf(boards);

      return Array.from({ length: boards.indices.length / 3 }, (_, face) =>
        boards.indices.slice(face * 3, face * 3 + 3).map((at) => corners[at]),
      )
        .filter(([{ wall, storey: on }]) => walls[wall].from === storey && on === storey)
        .filter(([{ wall }]) => walls[wall].meets.length === 0)
        .reduce(
          (sum, [a, b, c]) =>
            sum + Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2,
          0,
        );
    };

    expect(flights.map(({ storey }) => storey)).toEqual([0, 1]);

    for (const storey of [1, 2]) {
      const [whole, left] = [plain, climbed].map((sheets) => areaOn(sheets, storey));
      const { run } = flights[storey - 1];

      expect(whole).toBeGreaterThan(1.5);
      expect(whole - left).toBeCloseTo(flightWidth * run * (1 - wellFrom), 1);
    }

    // Steps are there, up to the top floor and no further.
    expect(countOf(climbed, "plain")).toBeGreaterThan(countOf(plain, "plain"));
    expect(house?.key).not.toBe(houseOf(town).key);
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
});
