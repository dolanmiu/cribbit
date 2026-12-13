import { describe, expect, it } from "vitest";

import { sampleCrib } from "../sampleCrib.test-utils";
import { needsAt } from "./needsAt";
import { passMinute } from "./passMinute";

describe("needsAt", () => {
  it("lives through every minute since the needs were stored", () => {
    const [pip] = sampleCrib().critters;
    const stored = { levels: pip.needs.levels, tending: pip.needs.tending };
    const twoMinutesOn = passMinute(
      passMinute(stored, pip.status, "anytime"),
      pip.status,
      "anytime",
    );

    expect(needsAt({ ...pip.needs, minute: 100 }, pip.status, 102, "anytime")).toEqual(
      twoMinutesOn,
    );
    expect(needsAt({ ...pip.needs, minute: 100 }, pip.status, 100, "anytime")).toEqual(stored);
  });

  it("holds a critter's hunger while it makes a meal, fills it as it eats, and ends with the washing up", () => {
    const levels = { hunger: 18, energy: 80, fun: 80, social: 80, hygiene: 80, comfort: 80 };
    const stored = { levels, tending: "hunger" as const, minute: 100 };
    // Fetch 4, mix 5, cook 5 and plate 2 come before 12 minutes of eating, then 5 of washing up.
    const meal = { dish: "omelette" as const, with: ["eggs", "cheese"] as const, startedAt: 100 };
    const at = (minute: number) => needsAt(stored, "complete", minute, "anytime", meal);

    expect(at(116)).toMatchObject({ tending: "hunger", levels: { hunger: 18 } });
    expect(at(116).levels.energy).toBeLessThan(80);
    expect(at(122).levels.hunger).toBeCloseTo(68);
    expect(at(128)).toMatchObject({ tending: "hunger", levels: { hunger: 100 } });
    expect(at(132).tending).toBe("hunger");
    expect(at(134)).toMatchObject({ tending: null });
    expect(at(140).levels.hunger).toBeLessThan(100);
  });
});
