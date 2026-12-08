import { describe, expect, it } from "vitest";

import { agentActivities, furnitureKinds, needKinds } from "@cribbit/models";

import { furnitureSpecs } from "./catalogue";

const uses = Object.values(furnitureSpecs).flatMap((spec) => spec.uses);

describe("furnitureSpecs", () => {
  it("sells something for every need, so a household can see to all of them at home", () => {
    for (const need of needKinds) {
      expect(uses, need).toContainEqual({ need });
    }
  });

  it("sells something for every step that takes an agent's critter from its desk, and for thinking", () => {
    for (const activity of agentActivities.filter((each) => each !== "writing")) {
      expect(uses, activity).toContainEqual({ activity });
    }
  });

  it("describes every kind the rules accept, each with ground to stand on", () => {
    expect(Object.keys(furnitureSpecs).sort()).toEqual([...furnitureKinds].sort());
    expect(Object.values(furnitureSpecs).every(({ width, depth }) => width > 0 && depth > 0)).toBe(
      true,
    );
  });
});
