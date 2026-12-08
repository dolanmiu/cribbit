import { describe, expect, it } from "vitest";

import type { Vec2 } from "../../building/geometry/vec2";
import { findPath } from "../../building/navigation/findPath";
import { isStepBlocked } from "../../building/navigation/navNeighbours";
import { critterPlaces, wanderEvery } from "../places/critterPlaces";
import { outTray, standAt, taskBoard } from "../places/workYard";
import { groundBlockers, meadowGrounds } from "./meadowGrounds";

const household = 5;
const blockers = groundBlockers(household);

const crowd = (status: "working" | "blocked" | "complete") =>
  Array.from({ length: household }, (_, index) => ({
    id: `c${index}`,
    status,
  }));

/**
 * Every spot a household of five can be sent to: each desk, the waiting line,
 * everywhere on the lawn they wander, and the task board and out-tray.
 */
const spots = [
  ...(["working", "blocked"] as const).flatMap((status) =>
    critterPlaces(crowd(status)).map(({ spot }) => spot),
  ),
  ...[0, 1, 2, 3].flatMap((round) =>
    critterPlaces(crowd("complete"), round * wanderEvery * 1000 + 1).map(({ spot }) => spot),
  ),
  ...[0, 1, 2].flatMap((slot) => [standAt(taskBoard, slot), standAt(outTray, slot)]),
];

function crossesAnything(path: readonly Vec2[]): boolean {
  return path.slice(1).some((to, index) => isStepBlocked(blockers, path[index], to));
}

describe("groundBlockers", () => {
  it("leaves a way from every spot to every other, round the cottage, desks, board and tray", () => {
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
