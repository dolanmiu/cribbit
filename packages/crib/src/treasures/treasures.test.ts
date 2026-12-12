import { describe, expect, it } from "vitest";

import {
  foundTreasures,
  hasFound,
  newlyFound,
  startingTallies,
  type Tallies,
  treasureProgress,
} from "./treasures";

const tallied = (done: number, lookedOver: number): Tallies => ({
  done,
  lookedOver,
  last: { kind: "done", taskId: "t1" },
  stored: true,
});

describe("treasures", () => {
  it("finds nothing in a crib that has counted nothing", () => {
    expect(foundTreasures(startingTallies)).toEqual([]);
    expect(treasureProgress(startingTallies, "garden-gnome")).toEqual({ counted: 0, reach: 10 });
  });

  it("finds each treasure as the tally behind it reaches its milestone, and keeps it", () => {
    const tallies = tallied(12, 1);

    expect(foundTreasures(tallies)).toEqual(["watering-can", "garden-gnome", "spyglass"]);
    expect(hasFound(tallies, "sundial")).toBe(false);
    expect(treasureProgress(tallies, "sundial")).toEqual({ counted: 12, reach: 50 });
    expect(treasureProgress(tallies, "watering-can")).toEqual({ counted: 1, reach: 1 });
  });

  it("says what just turned up, once", () => {
    expect(newlyFound(tallied(9, 0), tallied(10, 1))).toEqual(["garden-gnome", "spyglass"]);
    expect(newlyFound(tallied(10, 1), tallied(11, 1))).toEqual([]);
  });
});
