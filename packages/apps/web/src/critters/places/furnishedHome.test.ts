import { describe, expect, it } from "vitest";

import {
  critterReach,
  emptyPlan,
  furnishedHome,
  householdScale,
  isTaken,
  type PlacedFurniture,
  quarterTurn,
  wallHalf,
} from "@cribbit/crib/ground";

import { built, p } from "../../building/planFixtures.test-utils";

const piece = (
  id: string,
  kind: PlacedFurniture["kind"],
  x: number,
  z: number,
  rotation = 0,
): PlacedFurniture => {
  return { id, kind, at: p(x, z), rotation };
};

describe("furnishedHome", () => {
  it("puts a piece's seats where it stands, turned with it and facing into it", () => {
    const { seats } = furnishedHome([piece("f1", "bookshelf", 0, 5, quarterTurn)], emptyPlan);

    expect(seats).toHaveLength(2);
    expect(seats.map(({ furnitureId, uses }) => ({ furnitureId, uses }))).toEqual([
      { furnitureId: "f1", uses: [] },
      { furnitureId: "f1", uses: [] },
    ]);
    // Turned a quarter, the shelf faces +x, so its readers stand on that side looking back at it.
    expect(seats[0].at.x).toBeCloseTo(0.33);
    expect(seats[0].at.z).toBeCloseTo(5.15);
    expect(Math.sin(seats[0].facing)).toBeCloseTo(-1);
  });

  it("sits a critter in a bed or an armchair, off the ground", () => {
    const { seats } = furnishedHome([piece("f1", "bed", 0, 5)], emptyPlan);

    expect(seats).toHaveLength(1);
    expect(seats[0].rise).toBeGreaterThan(0);
    expect(seats[0].uses).toEqual([{ need: "energy" }]);
  });

  it("leaves out seats pushed against a wall or into another piece", () => {
    const shelf = piece("f1", "bookshelf", 0, 5);

    expect(furnishedHome([shelf], built([p(-2, 5.36), p(2, 5.36)])).seats).toHaveLength(0);
    expect(furnishedHome([shelf, piece("f2", "toy-chest", 0.15, 5.48)], emptyPlan).seats).toEqual(
      furnishedHome([piece("f2", "toy-chest", 0.15, 5.48)], emptyPlan).seats,
    );
  });

  it("shuffles a critter over in a seat too near a wall for all of it to fit", () => {
    const wall = built([p(-2, 5.5), p(2, 5.5)]);
    const [free] = furnishedHome([piece("f1", "bookshelf", 0, 5)], emptyPlan).seats;
    const [snug] = furnishedHome([piece("f1", "bookshelf", 0, 5)], wall).seats;

    expect(5.5 - free.at.z).toBeLessThan(critterReach * householdScale + wallHalf);
    expect(5.5 - snug.at.z).toBeCloseTo(critterReach * householdScale + wallHalf);
    expect(snug.at.x).toBeCloseTo(free.at.x);
  });

  it("gives no seat in a bed with no room in front to get in", () => {
    const walled = built([p(-2, 5.45), p(2, 5.45)]);

    expect(furnishedHome([piece("f1", "bed", 0, 5)], walled).seats).toHaveLength(0);
    expect(furnishedHome([piece("f1", "bed", 0, 5, Math.PI)], walled).seats).toHaveLength(1);
  });

  it("keeps critters off ground a solid piece covers, but not off a rug", () => {
    const home = furnishedHome(
      [piece("f1", "tea-table", 0, 5), piece("f2", "rug", 2, 5)],
      emptyPlan,
    );

    expect(isTaken(home, p(0.2, 5.2))).toBe(true);
    expect(isTaken(home, p(2, 5))).toBe(false);
    expect(isTaken(home, p(0, 7))).toBe(false);
  });
});
