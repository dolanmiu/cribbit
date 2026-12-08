import { describe, expect, it } from "vitest";

import type { Vec2 } from "../../building/geometry/vec2";
import { findPath } from "../../building/navigation/findPath";
import { isStepBlocked } from "../../building/navigation/navNeighbours";
import { critterPlaces } from "../places/critterPlaces";
import { groundBlockers, meadowGrounds } from "./meadowGrounds";

const household = 5;
const blockers = groundBlockers(household);

/** Every spot a household of five can be sent to: each desk, the waiting line and the lawn. */
const spots = (["working", "blocked", "complete"] as const).flatMap((status) =>
  critterPlaces(Array.from({ length: household }, (_, index) => ({ id: `c${index}`, status }))).map(
    ({ spot }) => spot,
  ),
);

function crossesAnything(path: readonly Vec2[]): boolean {
  return path.slice(1).some((to, index) => isStepBlocked(blockers, path[index], to));
}

describe("groundBlockers", () => {
  it("leaves a way from every spot to every other, round the cottage and the desks", () => {
    for (const from of spots) {
      for (const to of spots) {
        const path = findPath(blockers, meadowGrounds, from, to);

        expect(path, `${from.x},${from.z} to ${to.x},${to.z}`).not.toBeNull();
        expect(crossesAnything(path ?? [])).toBe(false);
      }
    }
  });

  it("sends a critter on the lawn behind the cottage round it to reach its desk", () => {
    const [desk] = critterPlaces([{ id: "pip", status: "working" }]);
    const path = findPath(blockers, meadowGrounds, { x: -2.8, z: 2.4 }, desk.spot) ?? [];

    expect(path.length).toBeGreaterThan(2);
    expect(crossesAnything(path)).toBe(false);
  });
});
