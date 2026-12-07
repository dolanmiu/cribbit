import { describe, expect, it } from "vitest";

import { built, p } from "../planFixtures.test-utils";
import { snapToPlan } from "./snapping";

describe("snapToPlan", () => {
  const plan = built([p(1, 1), p(1.2, 1)], [p(3, 0), p(3, 4)]);

  it("prefers the nearest joint within reach", () => {
    expect(snapToPlan(plan, p(1.05, 1), [])).toEqual({ at: p(1, 1), joined: true });
    expect(snapToPlan(plan, p(1.15, 1), [])).toEqual({ at: p(1.2, 1), joined: true });
  });

  it("falls back to the nearest point on a wall, then to the point itself", () => {
    expect(snapToPlan(plan, p(2.8, 2), [])).toEqual({ at: p(3, 2), joined: true });
    expect(snapToPlan(plan, p(5, 2), [])).toEqual({ at: p(5, 2), joined: false });
  });

  it("joins extra points that are not built yet", () => {
    expect(snapToPlan(plan, p(5, 2.1), [p(5, 2)])).toEqual({ at: p(5, 2), joined: true });
  });
});
