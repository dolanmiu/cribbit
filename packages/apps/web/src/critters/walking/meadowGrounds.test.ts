import { describe, expect, it } from "vitest";

import type { Vec2 } from "../../building/geometry/vec2";
import { findPath } from "../../building/navigation/findPath";
import { isStepBlocked } from "../../building/navigation/navNeighbours";
import { critterPlaces, wanderEvery } from "../places/critterPlaces";
import { needSeat, swimSeat } from "../places/needSpots";
import { stations } from "../places/stations";
import { outTray, standAt, taskBoard } from "../places/workYard";
import { groundBlockers, meadowGrounds } from "./meadowGrounds";

const household = 5;
const blockers = groundBlockers(household);

const crowd = (status: "working" | "blocked" | "complete") =>
  Array.from({ length: household }, (_, index) => ({
    id: `c${index}`,
    status,
    activity: null,
    tending: null,
  }));

/**
 * Every spot a household of five can be sent to: each desk, the waiting line,
 * everywhere on the lawn they wander, the task board and out-tray, every
 * seat for a break, and in the pond, wading in at its beach for a swim.
 */
const spots = [
  ...(["working", "blocked"] as const).flatMap((status) =>
    critterPlaces(crowd(status)).map(({ spot }) => spot),
  ),
  ...[0, 1, 2, 3].flatMap((round) =>
    critterPlaces(crowd("complete"), round * wanderEvery * 1000 + 1).map(({ spot }) => spot),
  ),
  ...[taskBoard, outTray, ...Object.values(stations)].flatMap((fitting) =>
    [0, 1, 2].map((slot) => standAt(fitting, slot)),
  ),
  ...(["hunger", "energy", "fun", "social", "hygiene", "comfort"] as const).flatMap((need) =>
    [0, 1, 2].map((turn) => needSeat(need, turn).at),
  ),
  ...[0, 1, 2].map((turn) => swimSeat(turn).at),
];

const crossesAnything = (path: readonly Vec2[]): boolean => {
  return path.slice(1).some((to, index) => isStepBlocked(blockers, path[index], to));
};

describe("groundBlockers", () => {
  it("leaves a way from every spot to the garden and back, round the desks and fittings", () => {
    // Every spot reaching one spot in the middle of the garden, and being
    // reached from it, means every spot can reach every other.
    const garden = { x: 0, z: 3.5 };

    for (const spot of spots) {
      for (const [from, to] of [
        [spot, garden],
        [garden, spot],
      ]) {
        const path = findPath(blockers, meadowGrounds, from, to);

        expect(path, `${from.x},${from.z} to ${to.x},${to.z}`).not.toBeNull();
        expect(crossesAnything(path ?? [])).toBe(false);
      }
    }
  });

  it("walks a critter from any desk to the tray, the board and every station without going through anything", () => {
    const desks = critterPlaces(crowd("working")).map(({ spot }) => spot);

    for (const desk of desks) {
      for (const call of [outTray, taskBoard, ...Object.values(stations)].flatMap((fitting) =>
        [0, 1, 2].map((slot) => standAt(fitting, slot)),
      )) {
        expect(crossesAnything(findPath(blockers, meadowGrounds, desk, call) ?? [])).toBe(false);
      }
    }
  });

  it("walks a critter straight over the open lawn behind the garden, with nothing standing there", () => {
    const path = findPath(blockers, meadowGrounds, { x: -2.6, z: -0.4 }, { x: -1, z: 0.8 });

    expect(path).toHaveLength(2);
  });
});
