import { describe, expect, it } from "vitest";

import { passMinute } from "@cribbit/crib";

import { sampleCritters } from "../critters/sampleCritters";
import { openMeadow, passMeadowMinute } from "./meadowLife";

describe("meadow life", () => {
  it("opens mid-morning on day one with the household as it arrived", () => {
    const life = openMeadow(sampleCritters);

    expect(life.minute).toBe(9 * 60 + 40);
    expect(life.critters).toBe(sampleCritters);
  });

  it("moves the clock on and lets every critter live through the minute", () => {
    const life = passMeadowMinute(openMeadow(sampleCritters));

    expect(life.minute).toBe(9 * 60 + 41);
    expect(life.critters.map((critter) => critter.needs)).toEqual(
      sampleCritters.map((critter) => passMinute(critter.needs, critter.status, critter.breaks)),
    );
    expect(life.critters.map((critter) => critter.task)).toEqual(
      sampleCritters.map((critter) => critter.task),
    );
  });
});
