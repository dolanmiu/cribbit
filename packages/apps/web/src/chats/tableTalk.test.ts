import { describe, expect, it } from "vitest";

import { diningTables, tableTalk, talkEveryMs } from "./tableTalk";

const curry = {
  dish: "curry",
  with: ["chickpeas", "curry-paste", "rice", "onion"],
  startedAt: 0,
} as const;

describe("tableTalk", () => {
  it("has the critters at a table take turns saying something, a line at a time", () => {
    const tables = new Map([["table-1", ["pip", "clover"]]]);
    const meals = new Map([
      ["pip", curry],
      ["clover", curry],
    ]);
    const said = Array.from({ length: 8 }, (_, round) =>
      tableTalk(tables, meals, round * talkEveryMs),
    );

    expect(said.every((speech) => speech.length === 1)).toBe(true);
    expect(new Set(said.map(([{ critterId }]) => critterId))).toEqual(new Set(["pip", "clover"]));
    expect(said.every(([{ words }]) => typeof words === "string" && words.length > 0)).toBe(true);
    expect(tableTalk(tables, meals, 3 * talkEveryMs)).toEqual(said[3]);
  });

  it("leaves a critter eating alone in peace", () => {
    expect(tableTalk(new Map([["table-1", ["pip"]]]), new Map(), 0)).toEqual([]);
  });
});

describe("diningTables", () => {
  it("lists who's sat at each dining table, and nothing else", () => {
    const furniture = [
      { id: "table-1", kind: "dining-table" as const },
      { id: "table-2", kind: "dining-table" as const },
      { id: "bed-1", kind: "bed" as const },
    ];
    const users = new Map([
      ["table-1", ["pip", "clover"]],
      ["bed-1", ["bramble"]],
    ]);

    expect(diningTables(furniture, users)).toEqual(
      new Map([
        ["table-1", ["pip", "clover"]],
        ["table-2", []],
      ]),
    );
  });
});
