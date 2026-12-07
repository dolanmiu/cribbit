import { describe, expect, it } from "vitest";

import { containsTile, type Lot, snapToLot } from "./lot";

const lot: Lot = { minX: -2, minZ: 0, maxX: 3, maxZ: 4 };

describe("snapToLot", () => {
  it("rounds a ground position to the nearest corner", () => {
    expect(snapToLot(lot, { x: 1.4, z: 2.6 })).toEqual({ x: 1, z: 3 });
  });

  it("keeps drags that stray off the lot on its edge", () => {
    expect(snapToLot(lot, { x: -9, z: 12 })).toEqual({ x: -2, z: 4 });
  });

  it("never produces a negative zero that would print as a different key", () => {
    expect(Object.is(snapToLot(lot, { x: -0.4, z: 0 }).x, 0)).toBe(true);
  });
});

describe("containsTile", () => {
  it("counts a tile by its north-west corner, so the far edge holds no tiles", () => {
    expect(containsTile(lot, { x: -2, z: 0 })).toBe(true);
    expect(containsTile(lot, { x: 2, z: 3 })).toBe(true);
    expect(containsTile(lot, { x: 3, z: 3 })).toBe(false);
    expect(containsTile(lot, { x: 0, z: 4 })).toBe(false);
    expect(containsTile(lot, { x: -3, z: 1 })).toBe(false);
    expect(containsTile(lot, { x: 0, z: -1 })).toBe(false);
  });
});
