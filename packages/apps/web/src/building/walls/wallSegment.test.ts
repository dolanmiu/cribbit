import { describe, expect, it } from "vitest";

import { createSegment, crossingDiagonal, isDiagonal, segmentKey } from "./wallSegment";

describe("wall segments", () => {
  it("treats a wall drawn either way as the same wall", () => {
    const east = createSegment({ x: 0, z: 0 }, { x: 1, z: 0 });
    const west = createSegment({ x: 1, z: 0 }, { x: 0, z: 0 });
    const south = createSegment({ x: 2, z: 1 }, { x: 2, z: 0 });

    expect(segmentKey(east)).toBe(segmentKey(west));
    expect(segmentKey(east)).toBe("0,0:1,0");
    expect(segmentKey(south)).toBe("2,0:2,1");
  });

  it("tells diagonals from walls along the grid", () => {
    expect(isDiagonal(createSegment({ x: 0, z: 0 }, { x: 1, z: 1 }))).toBe(true);
    expect(isDiagonal(createSegment({ x: 0, z: 0 }, { x: 0, z: 1 }))).toBe(false);
  });

  it("finds the other diagonal of the same tile, which a diagonal must not cross", () => {
    const fallingSouth = createSegment({ x: 3, z: 2 }, { x: 4, z: 3 });
    const risingNorth = createSegment({ x: 4, z: 2 }, { x: 3, z: 3 });

    expect(crossingDiagonal(fallingSouth)).toEqual(risingNorth);
    expect(crossingDiagonal(risingNorth)).toEqual(fallingSouth);
    expect(crossingDiagonal(createSegment({ x: 0, z: 0 }, { x: 1, z: 0 }))).toBeNull();
  });
});
