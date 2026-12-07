import { describe, expect, it } from "vitest";

import { emptyPlan } from "../building/plan/buildPlan";
import { built, p, wallBetween } from "../building/planFixtures.test-utils";
import { rebaseEdit } from "./planEdits";

describe("rebaseEdit", () => {
  it("fits a new door with the stored plan's next id, whatever the player's copy said", () => {
    const stored = { ...built([p(0, 0), p(4, 0)]), nextId: 7 };
    const wall = wallBetween(stored, p(0, 0), p(4, 0));
    const next = rebaseEdit(stored, {
      type: "fitOpening",
      id: "o2",
      wall,
      kind: "door",
      offset: 2,
    });

    expect(Object.keys(next.openings)).toEqual(["o7"]);
    expect(next.nextId).toBe(8);
  });

  it("changes nothing when the wall it was fitted to has gone", () => {
    const next = rebaseEdit(emptyPlan, {
      type: "fitOpening",
      id: "o1",
      wall: "w1",
      kind: "door",
      offset: 2,
    });

    expect(next).toBe(emptyPlan);
  });

  it("builds walls into the plan as it is stored now", () => {
    const stored = built([p(0, 0), p(4, 0)]);
    const next = rebaseEdit(stored, { type: "buildWalls", paths: [[p(0, 2), p(4, 2)]] });

    expect(Object.keys(next.walls)).toHaveLength(2);
  });
});
