import { describe, expect, it } from "vitest";

import { longestErrand } from "@punktown/models";

import { bathStageMinutes } from "../needs/bathing";
import type { CritterNeeds } from "../needs/needs";
import {
  bathStageAt,
  errandMinutes,
  errandsAt,
  orderedNeedAt,
  orderedPieceAt,
  shortestErrand,
  type StoredOrder,
} from "./order";

const levels = { hunger: 60, energy: 60, fun: 60, social: 60, hygiene: 60, comfort: 60 };
const watching: StoredOrder = { furnitureId: "tv-1", errand: "fun", startedAt: 100, minutes: 30 };

describe("errandMinutes", () => {
  it("keeps a critter at it until the need is full, for a short while at least, and a day at most", () => {
    // Fun comes back 90 points an hour, so from 10 it takes an hour.
    expect(errandMinutes("fun", 10)).toBe(60);
    expect(errandMinutes("fun", 98)).toBe(shortestErrand);
    expect(errandMinutes("energy", 0)).toBeLessThanOrEqual(longestErrand);
  });
});

describe("orderedNeedAt", () => {
  it("is the need while the errand is under way, and nothing before, after or for a meal", () => {
    expect(orderedNeedAt(watching, 99)).toBeNull();
    expect(orderedNeedAt(watching, 100)).toBe("fun");
    expect(orderedNeedAt(watching, 129)).toBe("fun");
    expect(orderedNeedAt(watching, 130)).toBeNull();
    expect(orderedNeedAt({ ...watching, startedAt: null, minutes: null }, 110)).toBeNull();
    expect(orderedNeedAt({ ...watching, errand: "meal" }, 110)).toBeNull();
    expect(orderedPieceAt(watching, 110)).toBe("tv-1");
    expect(orderedPieceAt(watching, 140)).toBeNull();
  });
});

describe("bathStageAt", () => {
  it("washes a critter sent to the bath first, however clean it is, then dries it and brushes its teeth", () => {
    const bathing: StoredOrder = { ...watching, errand: "hygiene" };
    const clean: CritterNeeds = { levels: { ...levels, hygiene: 99 }, tending: "hygiene" };
    const end = 130;

    expect(bathStageAt(clean, bathing, 100)).toBe("wash");
    expect(bathStageAt(clean, bathing, end - bathStageMinutes.teeth - 1)).toBe("dry");
    expect(bathStageAt(clean, bathing, end - 1)).toBe("teeth");
    // Gone by itself, it washes until it's nearly clean.
    expect(bathStageAt(clean, null, 100)).toBe("teeth");
  });
});

describe("errandsAt", () => {
  it("offers what a piece is for, in a word, and cooking where food is kept or cooked", () => {
    expect(errandsAt("tv")).toEqual([{ errand: "fun", verb: "Watch" }]);
    expect(errandsAt("pool-table")).toEqual([{ errand: "fun", verb: "Play" }]);
    expect(errandsAt("swimming-pool")).toEqual([{ errand: "fun", verb: "Swim" }]);
    expect(errandsAt("aquarium")).toEqual([{ errand: "fun", verb: "Watch" }]);
    expect(errandsAt("vivarium")).toEqual([{ errand: "fun", verb: "Look" }]);
    expect(errandsAt("fridge")).toEqual([{ errand: "meal", verb: "Prepare food" }]);
    expect(errandsAt("stove")).toEqual([{ errand: "meal", verb: "Prepare food" }]);
    expect(errandsAt("bathtub")).toEqual([{ errand: "hygiene", verb: "Bathe" }]);
    expect(errandsAt("snack-table")).toEqual([{ errand: "hunger", verb: "Snack" }]);
  });

  it("offers nothing at a piece for work, or for only a step of a meal", () => {
    expect(errandsAt("bookshelf")).toEqual([]);
    expect(errandsAt("kitchen-counter")).toEqual([]);
    expect(errandsAt("towel-rail")).toEqual([]);
  });
});
