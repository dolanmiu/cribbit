import { describe, expect, it } from "vitest";

import type { AgentStatus } from "@punktown/models";

import type { CritterNeeds, NeedLevels } from "./needs";
import { breaksOf, passMinute } from "./passMinute";

const levelsAt = (level: number, overrides: Partial<NeedLevels> = {}): NeedLevels => {
  return {
    hunger: level,
    energy: level,
    fun: level,
    social: level,
    hygiene: level,
    comfort: level,
    ...overrides,
  };
};

const passMinutes = (needs: CritterNeeds, status: AgentStatus, minutes: number): CritterNeeds => {
  return Array.from({ length: minutes }).reduce<CritterNeeds>(
    (current) => passMinute(current, status, "anytime"),
    needs,
  );
};

describe("passMinute", () => {
  it("drains every need by its own pace, quicker where the agent's work wears on it", () => {
    const rested = { levels: levelsAt(80), tending: null };

    const working = passMinutes(rested, "working", 60).levels;
    const done = passMinutes(rested, "complete", 60).levels;

    expect(working.hunger).toBeCloseTo(70);
    expect(working.energy).toBeCloseTo(72.5);
    expect(working.hygiene).toBeCloseTo(77);
    expect(done.hunger).toBeCloseTo(72);
    expect(done.energy).toBeCloseTo(77.5);
  });

  it("sends a critter to its lowest need once that is nearly empty", () => {
    const needs = { levels: levelsAt(80, { hunger: 15, comfort: 10 }), tending: null };

    expect(passMinute(needs, "working", "anytime").tending).toBe("comfort");
  });

  it("lets a need run low for a while before the critter sees to it", () => {
    const needs = { levels: levelsAt(25), tending: null };

    expect(passMinute(needs, "blocked", "anytime").tending).toBeNull();
  });

  it("refills the tended need while the rest keep draining", () => {
    const needs: CritterNeeds = { levels: levelsAt(50, { social: 10 }), tending: "hunger" };

    const later = passMinutes(needs, "complete", 15);

    expect(later.levels.hunger).toBeCloseTo(80);
    expect(later.levels.energy).toBeLessThan(50);
    expect(later.tending).toBe("hunger");
  });

  it("finishes topping a need up before moving on", () => {
    const needs: CritterNeeds = { levels: levelsAt(80, { hunger: 94 }), tending: "hunger" };

    const later = passMinute(needs, "complete", "anytime");

    expect(later.levels.hunger).toBeCloseTo(96);
    expect(later.tending).toBeNull();
  });

  it("keeps every level between empty and full", () => {
    const empty = passMinute({ levels: levelsAt(0), tending: null }, "working", "anytime");
    const brimming = passMinute(
      { levels: levelsAt(80, { hunger: 99.5 }), tending: "hunger" },
      "working",
      "anytime",
    );

    expect(empty.levels).toEqual(levelsAt(0));
    expect(empty.tending).toBe("hunger");
    expect(brimming.levels.hunger).toBe(100);
  });

  it("keeps a critter whose agent works at its task until the task is over", () => {
    const low = { levels: levelsAt(80, { hunger: 10 }), tending: null };

    expect(passMinute(low, "working", "between tasks").tending).toBeNull();
    expect(passMinute(low, "blocked", "between tasks").tending).toBeNull();
    expect(passMinute(low, "complete", "between tasks").tending).toBe("hunger");
  });
});

describe("breaksOf", () => {
  it("lets a critter with no agent take a break whenever it likes", () => {
    expect(breaksOf({ home: null })).toBe("anytime");
    expect(breaksOf({ home: "checkout" })).toBe("between tasks");
  });

  it("sees to what someone sent it to do, whatever it was doing, from the minute it sets off", () => {
    const napping = { levels: levelsAt(50, { energy: 10 }), tending: "energy" as const };
    const sent = passMinute(napping, "complete", "anytime", null, "fun");

    expect(sent.tending).toBe("fun");
    expect(sent.levels.fun).toBeCloseTo(51.5);
    expect(sent.levels.energy).toBeLessThan(10);
    // A meal comes first: nobody is sent anywhere in the middle of one.
    expect(passMinute(napping, "complete", "anytime", "eat", "fun").tending).toBe("hunger");
  });
});
