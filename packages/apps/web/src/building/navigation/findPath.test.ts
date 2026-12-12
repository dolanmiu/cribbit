import { describe, expect, it } from "vitest";

import type { Vec2 } from "../geometry/vec2";
import type { Area } from "../lot/lot";
import { built, p, sides } from "../planFixtures.test-utils";
import { findPath } from "./findPath";
import { navBlockers } from "./navBlockers";
import { isStepBlocked } from "./navNeighbours";

const lot: Area = { minX: 0, minZ: 0, maxX: 6, maxZ: 6 };

/** A wall across the middle of the lot, with a way round at its north end. */
const fence = [{ from: p(3, 1), to: p(3, 6) }];

const legs = (path: readonly Vec2[]) => {
  return path.slice(1).map((to, index) => ({ from: path[index], to }));
};

describe("findPath", () => {
  it("walks straight where nothing is in the way", () => {
    expect(findPath([], lot, p(1, 1), p(5, 5))).toEqual([p(1, 1), p(5, 5)]);
  });

  it("goes round a wall in a few straight legs, never through it", () => {
    const path = findPath(fence, lot, p(1, 4), p(5, 4));

    expect(path).not.toBeNull();
    expect(path?.at(0)).toEqual(p(1, 4));
    expect(path?.at(-1)).toEqual(p(5, 4));
    expect(path?.length).toBeLessThanOrEqual(4);
    expect(legs(path ?? []).some((leg) => isStepBlocked(fence, leg.from, leg.to))).toBe(false);
    expect(Math.min(...(path ?? []).map((point) => point.z))).toBeLessThan(1);
  });

  it("finds no way into a room with no door", () => {
    const room = navBlockers(built(...sides(2, 2, 2)));

    expect(findPath(room, lot, p(1, 1), p(3, 3))).toBeNull();
  });
});
