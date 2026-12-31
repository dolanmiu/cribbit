import { describe, expect, it } from "vitest";

import type { Pose } from "@punktown/crib/ground";

import { nodPitch, type Posture, postureAt } from "./poses";

/** The most a posture's `part` reaches over a stretch of time, sampled finely. */
const most = (pose: Pose, part: keyof Posture, seconds: number): number => {
  return Math.max(
    ...Array.from({ length: 400 }, (_, step) =>
      Math.abs(postureAt(pose, (step * seconds) / 400)[part]),
    ),
  );
};

describe("postureAt", () => {
  it("patters at a desk, hops to catch your eye, and sits still at rest", () => {
    expect(most("desk", "lift", 2)).toBeGreaterThan(0);
    expect(most("desk", "lift", 2)).toBeLessThan(most("you", "lift", 2));
    expect(most("rest", "lift", 20)).toBe(0);
  });

  it("looks up from the desk now and then to glance about and stretch", () => {
    expect(most("desk", "turn", 30)).toBeGreaterThan(0.5);
    expect(most("desk", "stretch", 30)).toBeGreaterThan(0.05);
  });

  it("looks about while resting", () => {
    expect(most("rest", "turn", 20)).toBeGreaterThan(0.3);
  });

  it("hops for good work and hangs its head over bad", () => {
    expect(most("cheer", "lift", 1)).toBeGreaterThan(0.15);
    expect(postureAt("slump", 1).pitch).toBeGreaterThan(0.2);
    expect(postureAt("slump", 1).lift).toBeLessThan(0);
  });

  it("shifts small moments by a critter's phase, so neighbours aren't in step", () => {
    expect(postureAt("desk", 0.8, 0)).not.toEqual(postureAt("desk", 0.8, 5));
  });
});

describe("nodPitch", () => {
  it("dips once and comes back up", () => {
    expect(nodPitch(0.3)).toBeGreaterThan(0.3);
    expect(nodPitch(0)).toBeCloseTo(0);
    expect(nodPitch(1)).toBe(0);
  });
});
