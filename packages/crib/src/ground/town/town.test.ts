import { describe, expect, it } from "vitest";

import type { StoredBlock } from "@punktown/models";

import { heightOf, isJoined, lookAt, type Town, townOf } from "./town";
import { island, townWith } from "./town.test-utils";

describe("townOf", () => {
  it("reads back what was stored", () => {
    const town = townWith({ 4: ["house teal", "keep stone"] }, [5], [4, 5, 6]);

    expect(townOf(town)).toEqual(town);
  });

  it("leaves out what it doesn't know, rather than trip over it", () => {
    expect(
      townOf({
        land: { 4: true, 5: 1, 9999: true },
        blocks: {
          "4:0": "house teal",
          "4:99": "house teal",
          "9999:0": "house teal",
          "5:0": "house plaid",
          "6:0": "yurt teal",
          nonsense: "house teal",
        },
        paths: { 6: true, 9999: true, 7: "yes" },
      }),
    ).toEqual({ land: { 4: true }, blocks: { "4:0": "house teal" }, paths: { 6: true } });
  });

  it("starts a new crib as open sea", () => {
    expect(townOf(undefined)).toEqual({ land: {}, blocks: {}, paths: {} });
  });

  it("keeps the ground under a plan from before there was any sea", () => {
    expect(townOf({})).toEqual(island.town);
  });
});

describe("heightOf", () => {
  it("counts up to the highest block, over any gap below it", () => {
    const town: Town = {
      ...townWith({}),
      blocks: { "4:0": "house teal", "4:2": "house teal" },
    };

    expect(heightOf(town, 4)).toBe(3);
    expect(lookAt(town, 4, 1)).toBeNull();
    expect(heightOf(town, 5)).toBe(0);
  });
});

describe("isJoined", () => {
  it("runs square blocks of one look together, and never a round one", () => {
    const joined = (first: StoredBlock, second: StoredBlock) =>
      isJoined(townWith({ 4: [first], 5: [second] }), 4, 5, 0);

    expect(joined("house teal", "house teal")).toBe(true);
    expect(joined("castle stone", "castle stone")).toBe(true);
    expect(joined("house teal", "house poppy")).toBe(false);
    expect(joined("house stone", "castle stone")).toBe(false);
    expect(joined("tower teal", "tower teal")).toBe(false);
  });
});
