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

  it("feeds a critter eating its meal, and says what it's doing about it", () => {
    const opening = 9 * 60 + 40;
    const [first, ...rest] = sampleCritters;
    const meal = { dish: "porridge", with: ["oats", "milk"], startedAt: opening - 12 } as const;
    const hungry = {
      ...first,
      needs: { ...first.needs, levels: { ...first.needs.levels, hunger: 20 }, tending: "hunger" },
      meal,
      doing: null,
    } as const;
    const life = passMeadowMinute(openMeadow([hungry, ...rest]));

    expect(life.critters[0].needs.levels.hunger).toBeGreaterThan(20);
    expect(life.critters[0].needs.tending).toBe("hunger");
    expect(life.critters[0].doing).toBe("Eating porridge");
  });

  it("says a critter washing is in the bath, when the crib has one", () => {
    const [first, ...rest] = sampleCritters;
    const grubby = {
      ...first,
      needs: { ...first.needs, levels: { ...first.needs.levels, hygiene: 20 }, tending: "hygiene" },
    } as const;
    const household = [grubby, ...rest] as const;

    expect(passMeadowMinute(openMeadow(household)).critters[0].doing).toBe("Splashing in the pond");
    expect(
      passMeadowMinute(openMeadow(household), [{ id: "bath-1", kind: "bathtub" }]).critters[0]
        .doing,
    ).toBe("Having a bubble bath");
  });
});
