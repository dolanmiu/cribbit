import { describe, expect, it } from "vitest";

import { isStepBlocked } from "../building/navigation/navNeighbours";
import { p } from "../building/planFixtures.test-utils";
import { quarterTurn } from "./footprint";
import { furnitureBlockers } from "./furnitureBlockers";

describe("furnitureBlockers", () => {
  it("walls a solid piece in on every side", () => {
    const blockers = furnitureBlockers(
      [{ id: "a", kind: "bookshelf", at: p(0, 5), rotation: 0 }],
      0.3,
    );

    expect(blockers).toHaveLength(4);
    expect(isStepBlocked(blockers, p(0, 7), p(0, 5))).toBe(true);
    expect(isStepBlocked(blockers, p(0, 3), p(0, 5))).toBe(true);
  });

  it("leaves a bed open at its foot, wherever it's turned, so a critter can climb in", () => {
    for (const [turns, foot] of [
      [0, p(0, 7)],
      [1, p(2, 5)],
      [2, p(0, 3)],
      [3, p(-2, 5)],
    ] as const) {
      const blockers = furnitureBlockers(
        [{ id: "a", kind: "bed", at: p(0, 5), rotation: turns * quarterTurn }],
        0.3,
      );

      expect(blockers, `turned ${turns}`).toHaveLength(3);
      expect(isStepBlocked(blockers, foot, p(0, 5)), `turned ${turns}`).toBe(false);
      expect(isStepBlocked(blockers, p(-foot.x, 10 - foot.z), p(0, 5)), `turned ${turns}`).toBe(
        true,
      );
    }
  });

  it("lets critters walk straight over a rug", () => {
    expect(furnitureBlockers([{ id: "a", kind: "rug", at: p(0, 5), rotation: 0 }], 0.3)).toEqual(
      [],
    );
  });
});
