import { describe, expect, it } from "vitest";

import { sampleRunner } from "../sampleCrib.test-utils";
import { assignCritters, type HeldCritter } from "./assignCritters";

const free = (...ids: string[]): HeldCritter[] => ids.map((id) => ({ id, runner: null }));
const older = sampleRunner({ id: "older", startedAtMs: 1 });
const newer = sampleRunner({ id: "newer", startedAtMs: 2 });

function sharesOf(assignment: ReadonlyMap<string, string>): Record<string, string[]> {
  const shares: Record<string, string[]> = {};

  for (const [critter, runner] of assignment) {
    shares[runner] = [...(shares[runner] ?? []), critter];
  }

  return shares;
}

describe("assignCritters", () => {
  it("shares critters out evenly, the runner that arrived first taking any odd one", () => {
    const assignment = assignCritters(free("c", "a", "b"), [newer, older]);

    expect(sharesOf(assignment)).toEqual({ older: ["a", "b"], newer: ["c"] });
  });

  it("lets the runner with the earlier id go first when two arrived together", () => {
    const b = sampleRunner({ id: "b", startedAtMs: 5 });
    const a = sampleRunner({ id: "a", startedAtMs: 5 });

    expect(sharesOf(assignCritters(free("x"), [b, a]))).toEqual({ a: ["x"] });
  });

  it("gives a runner that offers more room a bigger share", () => {
    const snug = sampleRunner({ id: "snug", startedAtMs: 1, capacity: 2 });
    const roomy = sampleRunner({ id: "roomy", startedAtMs: 3, capacity: 6 });
    const assignment = assignCritters(free("a", "b", "c", "d"), [snug, roomy]);

    expect(sharesOf(assignment)).toEqual({ roomy: ["a", "b", "d"], snug: ["c"] });
  });

  it("leaves critters waiting once every runner is full, and all of them with no runners", () => {
    const small = sampleRunner({ id: "small", capacity: 1 });

    expect(sharesOf(assignCritters(free("a", "b"), [small]))).toEqual({ small: ["a"] });
    expect(assignCritters(free("a"), []).size).toBe(0);
  });

  it("keeps critters where they run, moving only enough to make room for a newcomer", () => {
    const held: HeldCritter[] = ["a", "b", "c", "d"].map((id) => ({ id, runner: "newer" }));
    const assignment = assignCritters(held, [older, newer]);

    expect(sharesOf(assignment)).toEqual({ newer: ["a", "b"], older: ["c", "d"] });
  });

  it("hands on the critters of a runner that has gone", () => {
    const held: HeldCritter[] = [
      { id: "a", runner: "older" },
      { id: "b", runner: "gone" },
    ];

    expect(sharesOf(assignCritters(held, [older]))).toEqual({ older: ["a", "b"] });
  });
});
