import { describe, expect, it } from "vitest";

import { bathActivity, bathStageOf, washOrder, washPlaceIn } from "./bathing";
import type { CritterNeeds, NeedKind } from "./needs";

const washing = (hygiene: number, tending: NeedKind | null = "hygiene"): CritterNeeds => ({
  levels: { hunger: 80, energy: 80, fun: 80, social: 80, hygiene, comfort: 80 },
  tending,
});

/** A critter that would rather a shower, and one that would rather a bath. */
const inTheShower = ["pip", "clover", "bramble", "acorn", "fern"].find(
  (id) => washOrder(id)[0] === "shower",
)!;
const soaker = ["pip", "clover", "bramble", "acorn", "fern"].find(
  (id) => washOrder(id)[0] === "bath",
)!;

describe("bathStageOf", () => {
  it("washes, then dries off, then brushes its teeth, as it gets clean", () => {
    expect(bathStageOf(washing(18))).toBe("wash");
    expect(bathStageOf(washing(72))).toBe("wash");
    expect(bathStageOf(washing(73))).toBe("dry");
    expect(bathStageOf(washing(84))).toBe("dry");
    expect(bathStageOf(washing(85))).toBe("teeth");
    expect(bathStageOf(washing(94.9))).toBe("teeth");
  });

  it("is nothing while a critter isn't washing", () => {
    expect(bathStageOf(washing(18, null))).toBeNull();
    expect(bathStageOf(washing(18, "hunger"))).toBeNull();
  });
});

describe("washOrder", () => {
  it("gives each critter a taste of its own for a shower or a bath, and keeps it", () => {
    expect(washOrder(inTheShower)).toEqual(["shower", "bath"]);
    expect(washOrder(soaker)).toEqual(["bath", "shower"]);
    expect(washOrder(soaker)).toEqual(washOrder(soaker));
  });
});

describe("washPlaceIn", () => {
  it("washes where it would rather, then wherever there is, then in the pond", () => {
    expect(washPlaceIn(soaker, ["shower", "bathtub"])).toBe("bath");
    expect(washPlaceIn(inTheShower, ["shower", "bathtub"])).toBe("shower");
    expect(washPlaceIn(soaker, ["shower"])).toBe("shower");
    expect(washPlaceIn(soaker, ["bed", "basin"])).toBe("pond");
  });
});

describe("bathActivity", () => {
  it("says what a critter washing is doing, step by step", () => {
    const kinds = ["shower", "bathtub", "basin"] as const;

    expect(bathActivity(inTheShower, washing(30), kinds)).toBe("Taking a shower");
    expect(bathActivity(soaker, washing(30), kinds)).toBe("Having a bubble bath");
    expect(bathActivity(soaker, washing(30), [])).toBe("Splashing in the pond");
    expect(bathActivity(soaker, washing(80), kinds)).toBe("Drying off with a towel");
    expect(bathActivity(soaker, washing(90), kinds)).toBe("Brushing its teeth");
    expect(bathActivity(soaker, washing(90), ["sink"])).toBe("Brushing its teeth");
    expect(bathActivity(soaker, washing(90), ["bathtub"])).toBe("Drying off with a towel");
    expect(bathActivity(soaker, washing(90, null), kinds)).toBeNull();
  });
});
