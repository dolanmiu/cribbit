import { describe, expect, it } from "vitest";

import { idleLift, strideAt, turnToward, walkSpeed } from "./walking";

const p = (x: number, z: number) => ({ x, z });

/** Samples a stretch of time finely, to see the most it lifts in that time. */
function highestLift(place: Parameters<typeof idleLift>[0], seconds: number): number {
  return Math.max(
    ...Array.from({ length: 200 }, (_, step) => idleLift(place, (step * seconds) / 200)),
  );
}

describe("strideAt", () => {
  it("walks along the path at an even pace, facing the way it goes", () => {
    const path = [p(0, 0), p(0, 4), p(3, 4)];
    const start = strideAt(path, 0);
    const turning = strideAt(path, 4 / walkSpeed + 0.5);

    expect(start.at).toEqual(p(0, 0));
    expect(start.facing).toBeCloseTo(0);
    expect(turning.at.z).toBeCloseTo(4);
    expect(turning.at.x).toBeCloseTo(0.5 * walkSpeed);
    expect(turning.facing).toBeCloseTo(Math.PI / 2);
    expect(turning.arrived).toBe(false);
  });

  it("hops along the way and lands when it arrives", () => {
    const path = [p(0, 0), p(4, 0)];
    const hopping = [0.1, 0.2, 0.3].map((seconds) => strideAt(path, seconds).lift);
    const end = strideAt(path, 60);

    expect(Math.max(...hopping)).toBeGreaterThan(0);
    expect(end).toMatchObject({ at: p(4, 0), lift: 0, arrived: true });
  });

  it("is already there when there is nowhere to walk", () => {
    expect(strideAt([p(2, 3)], 0)).toMatchObject({ at: p(2, 3), lift: 0, arrived: true });
  });
});

describe("turnToward", () => {
  it("turns a little at a time, the short way round", () => {
    const step = turnToward(3, -3, 0.01);

    expect(step).toBeGreaterThan(3);
    expect(turnToward(0, 1, 10)).toBeCloseTo(1);
  });
});

describe("idleLift", () => {
  it("patters at a desk, hops to catch your eye, and sits still at rest", () => {
    expect(highestLift("desk", 2)).toBeGreaterThan(0);
    expect(highestLift("desk", 2)).toBeLessThan(highestLift("you", 2));
    expect(highestLift("rest", 2)).toBe(0);
  });
});
