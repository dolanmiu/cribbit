import { describe, expect, it } from "vitest";

import { lerp, type Vec2 } from "../geometry/vec2";
import { p, sides, walled } from "../ground.test-utils";
import type { Area } from "../lot/lot";
import { findPath } from "./findPath";
import { navBlockers, roomBlockers } from "./navBlockers";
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

  it("leaves room beside the walls it goes past, on the way to somewhere by one", () => {
    const plan = walled([p(3, 1), p(3, 6)]);
    const blockers = [...navBlockers(plan), ...roomBlockers(plan, 0.25, 0.15)];
    /** How near a walk comes to the face of the wall, all the way along it. */
    const nearest = (path: readonly Vec2[] | null) =>
      Math.min(
        ...legs(path ?? [])
          .flatMap(({ from, to }) =>
            Array.from({ length: 41 }, (_, step) => lerp(from, to, step / 40)),
          )
          .filter(({ z }) => z >= 1)
          .map(({ x }) => Math.abs(x - 3)),
      );
    const round = findPath(blockers, lot, p(1, 4), p(5, 4));

    expect(nearest(findPath(navBlockers(plan), lot, p(1, 4), p(5, 4)))).toBeLessThan(0.2);
    expect(round).not.toBeNull();
    expect(nearest(round)).toBeGreaterThanOrEqual(0.25);

    // Right up against it there's no room to leave, so it goes all the same.
    const beside = findPath(blockers, lot, p(1, 4), p(3.1, 4));

    expect(beside?.at(-1)).toEqual(p(3.1, 4));
  });

  it("finds no way into a room with no door", () => {
    const room = navBlockers(walled(...sides(2, 2, 2)));

    expect(findPath(room, lot, p(1, 1), p(3, 3))).toBeNull();
  });
});
