import { describe, expect, it } from "vitest";

import { sampleHire } from "../../crib/sampleHires.test-utils";
import { sampleCritters } from "../../critters/sampleCritters";
import { headsFirst, teamHeads } from "./teamHeads";

const headsOf = (...hires: Parameters<typeof teamHeads>[1]) => [
  ...teamHeads(sampleCritters, hires),
];

describe("teamHeads", () => {
  it("is whoever manages others and works for nobody, with everyone under it counted", () => {
    expect(headsOf()).toEqual([]);
    expect(headsOf(sampleHire("clover", "bramble"), sampleHire("bramble", "pip"))).toEqual([
      ["clover", 2],
    ]);
  });

  it("counts a critter once however many ways work reaches it, under each of its heads", () => {
    expect(headsOf(sampleHire("pip", "bramble"), sampleHire("clover", "bramble"))).toEqual([
      ["pip", 1],
      ["clover", 1],
    ]);
    expect(
      headsOf(
        sampleHire("pip", "clover"),
        sampleHire("pip", "bramble"),
        sampleHire("clover", "bramble"),
      ),
    ).toEqual([["pip", 2]]);
  });

  it("leaves out a job that isn't agreed, on either side of it", () => {
    const refused = { agrees: false, why: "I've enough on." };

    expect(headsOf(sampleHire("pip", "clover", { hiredAnswer: null }))).toEqual([]);
    expect(
      headsOf(
        sampleHire("pip", "clover"),
        sampleHire("bramble", "pip", { managerAnswer: refused }),
      ),
    ).toEqual([["pip", 1]]);
  });

  it("goes by who is still in the town", () => {
    expect(headsOf(sampleHire("gone", "pip"), sampleHire("pip", "clover"))).toEqual([["pip", 1]]);
    expect(headsOf(sampleHire("pip", "gone"))).toEqual([]);
  });
});

describe("headsFirst", () => {
  it("brings the heads to the front, and keeps to the household's order otherwise", () => {
    const names = (heads: ReadonlyMap<string, number>) =>
      headsFirst(sampleCritters, heads).map(({ id }) => id);

    expect(names(new Map())).toEqual(["pip", "clover", "bramble"]);
    expect(names(new Map([["bramble", 1]]))).toEqual(["bramble", "pip", "clover"]);
    expect(
      names(
        new Map([
          ["bramble", 1],
          ["clover", 2],
        ]),
      ),
    ).toEqual(["clover", "bramble", "pip"]);
  });
});
