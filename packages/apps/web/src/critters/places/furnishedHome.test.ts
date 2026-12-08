import { describe, expect, it } from "vitest";

import { emptyPlan } from "../../building/plan/buildPlan";
import { built, p } from "../../building/planFixtures.test-utils";
import { type PlacedFurniture, quarterTurn } from "../../furniture/footprint";
import { furnishedHome, isTaken } from "./furnishedHome";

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
      { furnitureId: "f1", uses: [{ activity: "reading" }] },
      { furnitureId: "f1", uses: [{ activity: "reading" }] },
    ]);
    // Turned a quarter, the shelf faces +x, so its readers stand on that side looking back at it.
    expect(seats[0].at.x).toBeCloseTo(0.55);
    expect(seats[0].at.z).toBeCloseTo(5.25);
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

    expect(furnishedHome([shelf], built([p(-2, 5.6), p(2, 5.6)])).seats).toHaveLength(0);
    expect(furnishedHome([shelf, piece("f2", "toy-chest", 0.25, 5.8)], emptyPlan).seats).toEqual(
      furnishedHome([piece("f2", "toy-chest", 0.25, 5.8)], emptyPlan).seats,
    );
  });

  it("gives no seat in a bed with no room in front to get in", () => {
    const walled = built([p(-2, 5.75), p(2, 5.75)]);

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
