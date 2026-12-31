import { describe, expect, it } from "vitest";

import { acornSettings } from "@punktown/models";

import {
  basketCost,
  basketLines,
  canDeliver,
  larderByPiece,
  larderKept,
  larderRoom,
  orderHitches,
} from "./larder";

describe("the larder", () => {
  it("has room for what its fridges, freezers and pantries hold", () => {
    expect(larderRoom([])).toEqual({ chilled: 0, frozen: 0, dry: 0 });
    expect(larderRoom(["fridge", "fridge", "pantry", "bed"])).toEqual({
      chilled: 60,
      frozen: 0,
      dry: 40,
    });
  });

  it("counts what it keeps each way", () => {
    expect(larderKept({ milk: 2, eggs: 1, peas: 3, bread: 1 })).toEqual({
      chilled: 3,
      frozen: 3,
      dry: 1,
    });
  });

  it("prices a basket and lists it in the shop's order", () => {
    const basket = { chicken: 1, apple: 3 };

    expect(basketCost(basket)).toBe(7);
    expect(basketLines(basket)).toEqual([
      { kind: "apple", count: 3 },
      { kind: "chicken", count: 1 },
    ]);
  });

  it("says why a basket can't be delivered", () => {
    const basket = { milk: 3, peas: 1, bread: 1 };

    expect(orderHitches(basket, { milk: 28 }, ["fridge"], 2)).toEqual({
      short: 3,
      overfull: [
        { keeping: "chilled", over: 1 },
        { keeping: "frozen", over: 1 },
        { keeping: "dry", over: 1 },
      ],
    });
  });

  it("delivers a basket with room for it all and the acorns to pay", () => {
    const basket = { milk: 3, bread: 1 };
    const hitches = orderHitches(basket, {}, ["fridge", "pantry"], acornSettings.starting);

    expect(hitches).toEqual({ short: 0, overfull: [] });
    expect(canDeliver(hitches, basket)).toBe(true);
    expect(canDeliver(hitches, {})).toBe(false);
  });
});

describe("larderByPiece", () => {
  it("fills the first piece that keeps food its way, then the next", () => {
    const pieces = [
      { id: "a", kind: "fridge" as const },
      { id: "b", kind: "pantry" as const },
      { id: "c", kind: "fridge" as const },
    ];
    const shelves = larderByPiece(pieces, { milk: 25, eggs: 10, bread: 2, peas: 4 });

    expect(shelves.get("a")).toEqual([
      { kind: "milk", count: 25 },
      { kind: "eggs", count: 5 },
    ]);
    expect(shelves.get("c")).toEqual([{ kind: "eggs", count: 5 }]);
    expect(shelves.get("b")).toEqual([{ kind: "bread", count: 2 }]);
  });

  it("crowds what there's no room for into the last piece", () => {
    const shelves = larderByPiece([{ id: "a", kind: "fridge" }], { milk: 40 });

    expect(shelves.get("a")).toEqual([{ kind: "milk", count: 40 }]);
  });
});
