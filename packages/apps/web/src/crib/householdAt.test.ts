import { describe, expect, it } from "vitest";

import { passMinute } from "@punktown/crib";

import { sampleCritters } from "../critters/sampleCritters";
import { householdAt } from "./householdAt";
import { sampleCrib } from "./sampleCrib.test-utils";

describe("householdAt", () => {
  it("gives every stored critter its task and its needs at the minute", () => {
    const crib = sampleCrib();
    const household = householdAt(crib, crib.critters[0].needs.minute + 1);

    expect(household.map(({ name, task }) => ({ name, task }))).toEqual(
      sampleCritters.map(({ name, task }) => ({ name, task })),
    );
    expect(household[0].needs).toEqual(passMinute(sampleCritters[0].needs, "working", "anytime"));
  });
});
