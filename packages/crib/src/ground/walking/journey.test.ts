import { describe, expect, it } from "vitest";

import {
  arrivingIn,
  endNotReached,
  journeyAt,
  planJourney,
  standingAt,
  type Target,
  targetsAhead,
  walkSeconds,
} from "./journey";
import { groundWith } from "./meadowGrounds";
import { walkSpeed } from "./walking";

const target = (x: number, z: number, linger: number): Target => ({
  spot: { x, z },
  facing: 1,
  linger,
  pose: "board",
});

/** Along the x axis: a second's walk to a stop it lingers at for another, then a second more. */
const journey = planJourney(
  groundWith([]),
  { x: 0, z: 0 },
  [target(walkSpeed, 0, 1), target(2 * walkSpeed, 0, 0)],
  0,
);

describe("journeyAt", () => {
  it("walks each leg at the usual pace, facing the way it goes", () => {
    const point = journeyAt(journey, 0.5);

    expect(point.at.x).toBeCloseTo(0.5 * walkSpeed);
    expect(point.facing).toBeCloseTo(Math.PI / 2);
    expect(point.since).toBeNull();
  });

  it("lingers at a stop, facing as the stop asks, then goes on", () => {
    const lingering = journeyAt(journey, 1.5);
    const goingOn = journeyAt(journey, 2.5);

    expect(lingering).toMatchObject({
      at: { x: walkSpeed, z: 0 },
      facing: 1,
      leg: 0,
    });
    expect(lingering.since).toBeCloseTo(0.5);
    expect(goingOn.leg).toBe(1);
    expect(goingOn.at.x).toBeCloseTo(1.5 * walkSpeed);
  });

  it("stays at the last target for good", () => {
    expect(journeyAt(journey, 60)).toMatchObject({
      at: { x: 2 * walkSpeed, z: 0 },
      leg: 1,
    });
  });

  it("is already there for a critter standing still", () => {
    expect(journeyAt(standingAt(target(2, 2, 0)), 0)).toMatchObject({
      at: { x: 2, z: 2 },
      since: 0,
    });
  });
});

describe("targetsAhead", () => {
  it("keeps the stop a critter is walking to, but not one it has reached", () => {
    expect(targetsAhead(journey, journeyAt(journey, 0.5))).toEqual([target(walkSpeed, 0, 1)]);
    expect(targetsAhead(journey, journeyAt(journey, 1.5))).toEqual([]);
  });
});

describe("endNotReached", () => {
  it("keeps where a critter was going as a call, until it gets there", () => {
    expect(endNotReached(journey, journeyAt(journey, 0.5), 1.2)).toEqual([
      target(2 * walkSpeed, 0, 1.2),
    ]);
    expect(endNotReached(journey, journeyAt(journey, 2.5), 1.2)).toEqual([
      target(2 * walkSpeed, 0, 1.2),
    ]);
    expect(endNotReached(journey, journeyAt(journey, 4), 1.2)).toEqual([]);
  });
});

describe("arrivingIn", () => {
  const way = planJourney(groundWith([]), { x: 0, z: 0 }, [target(8, 0, 0)], 0);

  it("walks a journey in the time it's given, however far it is", () => {
    expect(walkSeconds(way)).toBeCloseTo(8 / walkSpeed);

    for (const seconds of [2, 5, 20]) {
      const hurried = arrivingIn(way, seconds);

      expect(journeyAt(hurried, seconds / 2).at.x).toBeCloseTo(4);
      expect(journeyAt(hurried, seconds - 0.05).since).toBeNull();
      expect(journeyAt(hurried, seconds + 0.05).since).toBeCloseTo(0.05);
    }
  });

  it("stands where it is when it has nowhere to go", () => {
    const here = arrivingIn(planJourney(groundWith([]), { x: 8, z: 0 }, [target(8, 0, 0)], 0), 0);

    expect(journeyAt(here, 0)).toMatchObject({ at: { x: 8, z: 0 }, facing: 1 });
  });
});
