import { describe, expect, it } from "vitest";

import type { AgentStatus } from "@cribbit/core/domain";

import type { CritterNeeds, NeedLevels } from "./needs";
import { passMinute } from "./passMinute";

function levelsAt(level: number, overrides: Partial<NeedLevels> = {}): NeedLevels {
  return {
    hunger: level,
    energy: level,
    fun: level,
    social: level,
    hygiene: level,
    comfort: level,
    ...overrides,
  };
}

function passMinutes(needs: CritterNeeds, status: AgentStatus, minutes: number): CritterNeeds {
  return Array.from({ length: minutes }).reduce<CritterNeeds>(
    (current) => passMinute(current, status),
    needs,
  );
}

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

    expect(passMinute(needs, "working").tending).toBe("comfort");
  });

  it("lets a need run low for a while before the critter sees to it", () => {
    const needs = { levels: levelsAt(25), tending: null };

    expect(passMinute(needs, "blocked").tending).toBeNull();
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

    const later = passMinute(needs, "complete");

    expect(later.levels.hunger).toBeCloseTo(96);
    expect(later.tending).toBeNull();
  });

  it("keeps every level between empty and full", () => {
    const empty = passMinute({ levels: levelsAt(0), tending: null }, "working");
    const brimming = passMinute(
      { levels: levelsAt(80, { hunger: 99.5 }), tending: "hunger" },
      "working",
    );

    expect(empty.levels).toEqual(levelsAt(0));
    expect(empty.tending).toBe("hunger");
    expect(brimming.levels.hunger).toBe(100);
  });
});
