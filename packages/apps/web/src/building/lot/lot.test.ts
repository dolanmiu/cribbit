import { describe, expect, it } from "vitest";

import { clampToLot, type Lot } from "./lot";

const lot: Lot = { minX: -2, minZ: 0, maxX: 2, maxZ: 3 };

describe("clampToLot", () => {
  it("keeps points on the lot and pulls strays back to its edge", () => {
    expect(clampToLot(lot, { x: 1.25, z: 2 })).toEqual({ x: 1.25, z: 2 });
    expect(clampToLot(lot, { x: -5, z: 7 })).toEqual({ x: -2, z: 3 });
  });
});
