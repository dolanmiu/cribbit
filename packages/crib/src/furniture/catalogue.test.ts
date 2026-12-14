import { describe, expect, it } from "vitest";

import { agentActivities, furnitureKinds, needKinds } from "@cribbit/models";

import { furnitureSpecs } from "./catalogue";

const uses = Object.values(furnitureSpecs).flatMap((spec) => spec.uses);

describe("furnitureSpecs", () => {
  it("sells something for every need, so a household can see to all of them at home", () => {
    for (const need of needKinds.filter((each) => each !== "hygiene")) {
      expect(uses, need).toContainEqual({ need });
    }

    expect(uses).toContainEqual({ bathroom: "shower" });
    expect(uses).toContainEqual({ bathroom: "bath" });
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

  it("seats someone at every piece that's for something, out of the way of a solid piece's edges", () => {
    for (const [kind, spec] of Object.entries(furnitureSpecs)) {
      const { uses, seats, blocks, width, depth, hooks, keeps } = spec;
      // A piece an agent works at through the crib's tools is for something too.
      const workedAt = hooks.length > 0 || keeps !== undefined;

      expect(seats.length > 0, kind).toBe(uses.length > 0 || workedAt);

      if (blocks === "all sides") {
        const clear = seats.every(
          ({ x, z }) => Math.abs(x) - width / 2 > 0.3 || Math.abs(z) - depth / 2 > 0.3,
        );

        expect(clear, kind).toBe(true);
      }
    }
  });

  it("names each piece's hooks once, each with a hint for the agent wiring it up", () => {
    for (const [kind, { hooks }] of Object.entries(furnitureSpecs)) {
      const keys = hooks.map(({ key }) => key);

      expect(new Set(keys).size, kind).toBe(keys.length);
      expect(
        hooks.every(({ key, hint }) => /^[a-z]+$/.test(key) && hint.length > 0),
        kind,
      ).toBe(true);
    }

    expect(furnitureSpecs.calendar.hooks.map(({ key }) => key)).toEqual(["today"]);
  });
});
