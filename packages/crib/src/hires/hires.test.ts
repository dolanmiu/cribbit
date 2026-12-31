import { describe, expect, it } from "vitest";

import { hireSettings } from "@punktown/models";

import {
  everyoneUnder,
  hireStanding,
  managersOf,
  offersFor,
  type StoredHire,
  teamOf,
  whyNotHire,
} from "./hires";
import { sampleHire } from "./hires.test-utils";

const no = { agrees: false, why: "I've enough on." };

const critter = (id: string, home: string | null = `${id}-home`) => ({
  id,
  name: `${id[0].toUpperCase()}${id.slice(1)}`,
  home,
});

const crib = (...hires: readonly StoredHire[]) => ({
  critters: [critter("pip"), critter("fern"), critter("moss"), critter("clover", null)],
  hires,
});

describe("hireStanding", () => {
  it("is a hire once both have agreed, and off as soon as either says no", () => {
    const offer = sampleHire("pip", "fern", { managerAnswer: null, hiredAnswer: null });

    expect(hireStanding(offer)).toBe("offered");
    expect(hireStanding({ ...offer, hiredAnswer: { agrees: true, why: "" } })).toBe("offered");
    expect(hireStanding({ ...offer, hiredAnswer: no })).toBe("refused");
    expect(hireStanding({ ...sampleHire("pip", "fern"), managerAnswer: no })).toBe("refused");
    expect(hireStanding(sampleHire("pip", "fern"))).toBe("hired");
  });
});

describe("the web of who works for whom", () => {
  const web = [
    sampleHire("pip", "moss", { offeredAtMs: 2 }),
    sampleHire("pip", "fern"),
    sampleHire("fern", "moss"),
    sampleHire("moss", "clover", { hiredAnswer: null }),
  ];

  it("has several managers to one critter, and teams under teams", () => {
    expect(teamOf(web, "pip").map(({ hired }) => hired)).toEqual(["fern", "moss"]);
    expect(managersOf(web, "moss").map(({ manager }) => manager)).toEqual(["fern", "pip"]);
    expect([...everyoneUnder(web, "pip")]).toEqual(["fern", "moss"]);
    expect([...everyoneUnder(web, "moss")]).toEqual([]);
  });

  it("puts an offer to whichever side has yet to answer it", () => {
    const suggested = sampleHire("fern", "pip", { managerAnswer: null, hiredAnswer: null });
    const refused = sampleHire("pip", "fern", { managerAnswer: no, hiredAnswer: null });

    expect(offersFor(web, "clover")).toEqual([{ hire: web[3], side: "hired" }]);
    expect(offersFor(web, "moss")).toEqual([]);
    expect(offersFor([suggested], "fern")).toEqual([{ hire: suggested, side: "manager" }]);
    expect(offersFor([suggested], "pip")).toEqual([{ hire: suggested, side: "hired" }]);
    expect(offersFor([refused], "fern")).toEqual([]);
  });
});

describe("whyNotHire", () => {
  it("lets a critter take on anyone with an agent, whoever else they work for", () => {
    expect(whyNotHire(crib(), "pip", "fern")).toBeNull();
    expect(whyNotHire(crib(sampleHire("moss", "fern")), "pip", "fern")).toBeNull();
  });

  it("turns down one that can't agree, or has the job already", () => {
    expect(whyNotHire(crib(), "pip", "clover")).toMatch(/Clover has no agent/);
    expect(whyNotHire(crib(), "pip", "gone")).toMatch(/isn't in the crib/);
    expect(whyNotHire(crib(), "pip", "pip")).toMatch(/can't work for itself/);
    expect(whyNotHire(crib(sampleHire("pip", "fern")), "pip", "fern")).toBe(
      "Fern already works for Pip.",
    );
  });

  it("never has a critter manage anyone it works under, however far up", () => {
    const chain = crib(sampleHire("pip", "fern"), sampleHire("fern", "moss"));

    expect(whyNotHire(chain, "moss", "pip")).toBe(
      "Moss works under Pip, so it can't manage it too.",
    );
    expect(whyNotHire(chain, "pip", "moss")).toBeNull();
  });

  it("keeps a team small enough for its manager to know", () => {
    const team = Array.from({ length: hireSettings.mostHired }, (_, index) =>
      sampleHire("pip", `helper-${index}`),
    );

    expect(whyNotHire(crib(...team), "pip", "fern")).toMatch(/already manages 12 critters/);
  });
});
