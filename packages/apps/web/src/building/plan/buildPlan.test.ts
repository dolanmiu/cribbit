import { describe, expect, it } from "vitest";

import { openingNear, wallsAt } from "@cribbit/crib/ground";

import { built, fitted, p, wallBetween } from "../planFixtures.test-utils";

describe("buildPlan queries", () => {
  const corner = built([p(0, 0), p(4, 0)], [p(4, 0), p(4, 3)]);
  const wall = wallBetween(corner, p(0, 0), p(4, 0));
  const plan = fitted(corner, wall, "window", 2);

  it("lists the walls that end at a joint", () => {
    const joint = Object.values(plan.nodes).find((node) => node.at.x === 4 && node.at.z === 0);

    expect(wallsAt(plan, joint?.id ?? "")).toHaveLength(2);
  });

  it("finds the fitting whose gap a point on the wall falls in", () => {
    expect(openingNear(plan, wall, p(2.2, 0.1))?.kind).toBe("window");
    expect(openingNear(plan, wall, p(3, 0))).toBeNull();
  });
});
