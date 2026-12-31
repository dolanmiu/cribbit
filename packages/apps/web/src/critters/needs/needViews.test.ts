import { describe, expect, it } from "vitest";

import type { NeedLevels } from "@punktown/crib";

import { bandOf, describeMood, findUnmetNeed } from "./needViews";

const levelsAt = (level: number): NeedLevels => {
  return {
    hunger: level,
    energy: level,
    fun: level,
    social: level,
    hygiene: level,
    comfort: level,
  };
};

describe("bandOf", () => {
  it("turns a bar low exactly where a critter would go and tend it", () => {
    expect(bandOf(29.9)).toBe("low");
    expect(bandOf(30)).toBe("fair");
    expect(bandOf(59.9)).toBe("fair");
    expect(bandOf(60)).toBe("good");
  });
});

describe("findUnmetNeed", () => {
  it("finds nothing while every need is out of the low band", () => {
    expect(findUnmetNeed({ levels: levelsAt(30), tending: null })).toBeNull();
  });

  it("picks the emptiest low need the critter is not already seeing to", () => {
    const levels = { ...levelsAt(80), hunger: 12, fun: 25, comfort: 18 };

    expect(findUnmetNeed({ levels, tending: null })).toBe("hunger");
    expect(findUnmetNeed({ levels, tending: "hunger" })).toBe("comfort");
  });
});

describe("describeMood", () => {
  it("says what a critter is doing about a need before anything else", () => {
    expect(describeMood({ levels: levelsAt(90), tending: "energy" })).toBe("Taking a nap");
    expect(
      describeMood({ levels: levelsAt(30), tending: "hunger" }, "Cooking a curry on the hob"),
    ).toBe("Cooking a curry on the hob");
  });

  it("sums up a critter left to itself by how full its needs are on average", () => {
    expect(describeMood({ levels: levelsAt(80), tending: null })).toBe("Feeling great");
    expect(describeMood({ levels: levelsAt(60), tending: null })).toBe("Content");
    expect(describeMood({ levels: levelsAt(40), tending: null })).toBe("A little frazzled");
    expect(describeMood({ levels: levelsAt(32), tending: null })).toBe("Worn out");
  });

  it("names a need that is running low before anyone has seen to it", () => {
    const levels = { ...levelsAt(90), social: 24, hygiene: 26 };

    expect(describeMood({ levels, tending: null })).toBe("Getting lonely");
  });
});
