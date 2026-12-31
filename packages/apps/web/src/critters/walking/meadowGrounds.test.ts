import { describe, expect, it } from "vitest";

import {
  cribFloors,
  findPath,
  type HomePlan,
  isStepBlocked,
  meadowGrounds,
  seatAt,
  standAt,
  type Vec2,
  yardOf,
} from "@punktown/crib/ground";
import { island, nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { critterPlaces } from "../places/critterPlaces";
import { wanderEvery } from "../places/restingSpots";

const household = 5;

const crowd = (status: "working" | "blocked" | "complete") =>
  Array.from({ length: household }, (_, index) => ({
    id: `c${index}`,
    status,
    activity: null,
    tending: null,
  }));

/** Some islands to live on: one from edge to edge, and one with a street of houses. */
const homes: readonly (readonly [string, HomePlan])[] = [
  ["open land", island],
  [
    "a small island with houses on it",
    {
      ...island,
      town: townWith(
        Object.fromEntries(nearPlots.slice(0, 5).map((plot) => [plot, 2])),
        nearPlots.slice(5, 9),
        nearPlots.slice(0, 90),
      ),
    },
  ],
];

describe.each(homes)("cribFloors on %s", (_name, home) => {
  const yard = yardOf(home, [], household);
  const {
    blockers: [blockers],
  } = cribFloors(home, [], yard);
  const crossesAnything = (path: readonly Vec2[]): boolean =>
    path.slice(1).some((to, index) => isStepBlocked(blockers, path[index], to));

  /** Everywhere a household of five can be sent to on foot. */
  const spots = [
    ...(["working", "blocked"] as const).flatMap((status) =>
      critterPlaces(crowd(status), yard).map(({ spot }) => spot),
    ),
    ...[0, 1, 2, 3].flatMap((round) =>
      critterPlaces(crowd("complete"), yard, round * wanderEvery * 1000 + 1).map(
        ({ spot }) => spot,
      ),
    ),
    ...[yard.taskBoard, yard.outTray, ...Object.values(yard.stations)].flatMap((fitting) =>
      fitting === null ? [] : [standAt(fitting, 0)],
    ),
    ...Object.values(yard.breaks).flatMap((spot) => [0, 1, 2].map((turn) => seatAt(spot, turn).at)),
  ];

  it("leaves a way from every spot to the middle of things and back, round everything", () => {
    // Every spot reaching one spot, and being reached from it, means every
    // spot can reach every other.
    const [middle] = yard.meeting;

    for (const spot of spots) {
      for (const [from, to] of [
        [spot, middle],
        [middle, spot],
      ]) {
        const path = findPath(blockers, meadowGrounds, from, to);

        expect(path, `${from.x},${from.z} to ${to.x},${to.z}`).not.toBeNull();
        expect(crossesAnything(path ?? [])).toBe(false);
      }
    }
  });
});
