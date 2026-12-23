import { describe, expect, it } from "vitest";

import type { BuildPlan } from "@cribbit/crib/ground";

import { built, p, sides } from "../planFixtures.test-utils";
import { housesIn } from "./houses";

const houseAt = (plan: BuildPlan, x: number, z: number): string | undefined => {
  const node = Object.values(plan.nodes).find(({ at }) => at.x === x && at.z === z);

  return node === undefined ? undefined : housesIn(plan).get(node.id);
};

describe("housesIn", () => {
  it("makes one house of walls that join up, and another of those that stand apart", () => {
    const plan = built(...sides(0, 0, 2), ...sides(5, 0, 2));

    expect(houseAt(plan, 0, 0)).toBe(houseAt(plan, 2, 2));
    expect(houseAt(plan, 5, 0)).toBe(houseAt(plan, 7, 2));
    expect(houseAt(plan, 0, 0)).not.toBe(houseAt(plan, 5, 0));
  });

  it("keeps the older house when a wall joins a newer one to it", () => {
    const apart = [...sides(0, 0, 2), ...sides(5, 0, 2)];
    const joined = built(...apart, [p(2, 0), p(5, 0)]);

    expect(houseAt(joined, 7, 2)).toBe(houseAt(built(...apart), 0, 0));
    expect(new Set(housesIn(joined).values()).size).toBe(1);
  });
});
